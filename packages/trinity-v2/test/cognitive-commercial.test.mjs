import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateNodePreflight,
  evaluateOrchestrationVerdict,
  updateNodeKalmanState,
} from '../src/lib/cognitive-engine.mjs';
import {
  decryptAtRest,
  encryptAtRest,
  verifyCommercialAccess,
} from '../src/lib/commercial-crypto.mjs';
import {
  createInitialRunContext,
  stepRepairStateMachine,
} from '../src/lib/repair-state-machine.mjs';

test('Kalman node filter tracks stability and preflight defers unstable or stale nodes', () => {
  let state = updateNodeKalmanState(null, { latencyMs: 120, ok: true, timestampMs: 1_000_000 });
  assert.ok(state.stabilityScore >= 0.85);

  const healthyPreflight = evaluateNodePreflight({
    heartbeat: { receivedAt: new Date(1_000_000).toISOString() },
    nodeState: state,
    tool: 'pc.fs_write',
    nowMs: 1_020_000,
  });
  assert.equal(healthyPreflight.canStart, true);

  // Simulate repeated failures degrading stability
  for (let i = 0; i < 4; i += 1) {
    state = updateNodeKalmanState(state, { latencyMs: 5000, ok: false, timestampMs: 1_030_000 + i * 1000 });
  }
  assert.ok(state.stabilityScore < 0.65);

  const deferred = evaluateNodePreflight({
    heartbeat: { receivedAt: new Date(1_033_000).toISOString() },
    nodeState: state,
    tool: 'pc.fs_write',
    nowMs: 1_035_000,
  });
  assert.equal(deferred.canStart, false);
  assert.equal(deferred.decision, 'DEFER_LOW_STABILITY');

  const highRiskVerdict = evaluateOrchestrationVerdict(
    { plannerConfidence: 0.9, criticRiskScore: 0.9, criticConcerns: ['Destructive write'] },
    { stabilityScore: 0.95 },
    true,
  );
  assert.equal(highRiskVerdict.action, 'REJECT_HIGH_RISK');
});

test('repair state machine caps retries at 2, escalates auth immediately, and requires new approval on mutating arg changes', () => {
  // 1. Auth error escalates immediately (0 repairs)
  const authCtx = createInitialRunContext({ tool: 'pc.fs_read', args: { path: 'README.md' }, nodeStability: 0.9 });
  const authStep = stepRepairStateMachine(authCtx, { ok: false, status: 401, code: 'AUTH_MISMATCH', message: 'Bad HMAC' });
  assert.equal(authStep.shouldExecuteNext, false);
  assert.equal(authStep.ctx.state, 'ESCALATED_TO_OWNER');
  assert.equal(authStep.ctx.repairCount, 0);

  // 2. Timeouts repair at most twice, then escalate
  const timeoutCtx = createInitialRunContext({ tool: 'pc.fs_read', args: { path: 'a.txt', maxChars: 10000 }, nodeStability: 0.9 });
  const r1 = stepRepairStateMachine(timeoutCtx, { ok: false, status: 504, code: 'DAEMON_TIMEOUT' });
  assert.equal(r1.shouldExecuteNext, true);
  assert.equal(r1.ctx.repairCount, 1);

  const r2 = stepRepairStateMachine(timeoutCtx, { ok: false, status: 504, code: 'DAEMON_TIMEOUT' });
  assert.equal(r2.shouldExecuteNext, true);
  assert.equal(r2.ctx.repairCount, 2);

  const r3 = stepRepairStateMachine(timeoutCtx, { ok: false, status: 504, code: 'DAEMON_TIMEOUT' });
  assert.equal(r3.shouldExecuteNext, false);
  assert.equal(r3.ctx.state, 'ESCALATED_TO_OWNER');
  assert.equal(r3.ctx.repairCount, 2);

  // 3. Mutating tool with changed path requires new approvalId
  const mutCtx = createInitialRunContext({ tool: 'pc.fs_write', args: { path: '/notes.txt', content: 'hi' }, approvalId: 'apr_1', nodeStability: 0.9 });
  const mutStep = stepRepairStateMachine(mutCtx, { ok: false, status: 400, code: 'POLICY_OR_EXEC_ERROR', message: 'Invalid path argument' });
  assert.equal(mutStep.shouldExecuteNext, false);
  assert.equal(mutStep.ctx.requiresNewApproval, true);
  assert.equal(mutStep.ctx.proposedRepairArgs.path, 'notes.txt');
});

test('commercial access grants unlimited Root Owner to Basterix, isolates Tenants, and AES-256-GCM detects ciphertext tampering', async () => {
  const ownerAccess = verifyCommercialAccess({ callerId: 'owner:basterix', estimatedCostCredits: 999 });
  assert.equal(ownerAccess.allowed, true);
  assert.equal(ownerAccess.role, 'ROOT_OWNER');
  assert.equal(ownerAccess.chargeCredits, 0);

  const activeTenant = verifyCommercialAccess({
    callerId: 'tenant:acme',
    tenant: { tenantId: 'acme', plan: 'starter', status: 'active', monthlyCreditsLimit: 100, creditsUsed: 20 },
    estimatedCostCredits: 5,
    requestedModel: '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
  });
  assert.equal(activeTenant.allowed, true);
  assert.equal(activeTenant.remainingCredits, 75);

  const overQuota = verifyCommercialAccess({
    callerId: 'tenant:acme',
    tenant: { tenantId: 'acme', plan: 'starter', status: 'active', monthlyCreditsLimit: 100, creditsUsed: 98 },
    estimatedCostCredits: 5,
  });
  assert.equal(overQuota.allowed, false);
  assert.equal(overQuota.code, 'QUOTA_EXCEEDED');

  const masterKey = 'vault-master-key-for-local-unit-test-only-32+';
  const encrypted = await encryptAtRest({ phone: '+421900000000', name: 'Test' }, masterKey, 'owner:basterix');
  assert.equal(encrypted.alg, 'AES-256-GCM');
  const decrypted = await decryptAtRest(encrypted, masterKey, 'owner:basterix');
  assert.equal(decrypted.name, 'Test');

  // Wrong AAD (cross-owner access) must fail decryption
  await assert.rejects(() => decryptAtRest(encrypted, masterKey, 'tenant:acme'));
});
