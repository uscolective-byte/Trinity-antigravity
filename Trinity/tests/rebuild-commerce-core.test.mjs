import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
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
  deductCreditsAndRecordUsage,
  processPaymentWebhook,
} from '../src/lib/d1-commerce.mjs';
import { executeMasterPipeline } from '../src/lib/rebuild-master-engine.mjs';
import {
  callBoundWorker,
  DEFAULT_MAX_HOP_DEPTH,
  hmacSha256Hex,
} from '../src/lib/rebuild-service-client.mjs';
import {
  getToolDefinition,
  listToolsByDomain,
  TOOL_CATALOG,
} from '../src/lib/rebuild-tool-catalog.mjs';
import { createWorker, WorkerDomainError } from '../src/lib/rebuild-worker-runtime.mjs';
import {
  createInitialRunContext,
  MAX_REPAIR_ATTEMPTS,
  stepRepairStateMachine,
} from '../src/lib/repair-state-machine.mjs';

const INTERNAL_SECRET = 'test-internal-signing-secret-32-chars-min';
const WEBHOOK_SECRET = 'test-payment-webhook-secret-32-chars-min';

function splitSqlStatements(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.replace(/--[^\r\n]*/g, '').trim())
    .filter(Boolean);
}

async function createCommerceD1() {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: 'rebuild-commerce-fixture',
          modules: true,
          script: 'export default { fetch() { return new Response("ok"); } };',
          d1Databases: {
            DB: `trinity-rebuild-commerce-${crypto.randomUUID()}`,
          },
        },
      ],
    }),
  );
  const db = await mf.getD1Database('DB', 'rebuild-commerce-fixture');
  const m69 = await readFile(new URL('../migrations/0069_commerce_core.sql', import.meta.url), 'utf8');
  const m70 = await readFile(new URL('../migrations/0070_seed_root_owner.sql', import.meta.url), 'utf8');
  for (const stmt of [...splitSqlStatements(m69), ...splitSqlStatements(m70)]) {
    await db.prepare(stmt).run();
  }
  return { mf, db, m70 };
}

test('migrations 0069 and 0070 apply cleanly in local Miniflare D1 and enforce atomic Root Owner vs Tenant quotas', async () => {
  const { mf, db, m70 } = await createCommerceD1();
  try {
    // Re-applying 0070 must stay idempotent via INSERT OR IGNORE
    for (const stmt of splitSqlStatements(m70)) {
      await db.prepare(stmt).run();
    }

    const ownerTenant = await db
      .prepare('SELECT tenant_id, owner_user_id, custom_domain, domain_lease_status FROM tenants WHERE tenant_id = ?1')
      .bind('owner-basterix')
      .first();
    assert.equal(ownerTenant.owner_user_id, 'owner:basterix');
    assert.equal(ownerTenant.custom_domain, 'auru.space');
    assert.equal(ownerTenant.domain_lease_status, 'active');

    // CHECK constraint rejects invalid plan_code
    await assert.rejects(() => db.prepare(
      `INSERT INTO subscriptions (
        subscription_id, tenant_id, plan_code, status, billing_provider,
        monthly_credits_limit, credits_used, current_period_start, current_period_end
      ) VALUES ('sub-invalid', 'owner-basterix', 'invalid_plan', 'active', 'paypal', 100, 0, '2026-01-01T00:00:00Z', '2026-12-31T00:00:00Z')`,
    ).run());

    // Root Owner bypasses quota with 0 credits charged
    const ownerRes = await deductCreditsAndRecordUsage(db, {
      tenantId: 'owner-basterix',
      subscriptionId: 'sub-root-basterix',
      traceId: 'trace-unified-owner-1',
      callerId: 'owner:basterix',
      modelUsed: 'claude-sonnet-deep',
      inputTokens: 300,
      outputTokens: 500,
      creditsToCharge: 25,
      estimatedCostMicroEur: 7840,
    });
    assert.equal(ownerRes.ok, true);
    assert.equal(ownerRes.role, 'ROOT_OWNER');
    assert.equal(ownerRes.creditsCharged, 0);

    // Paying tenant with strict 10-credit quota and starter model restriction
    await db.prepare(
      `INSERT INTO tenants (tenant_id, owner_user_id, company_name, contact_email, status)
       VALUES ('tenant-acme', 'user-acme', 'Acme Corp', 'billing@acme.test', 'active')`,
    ).run();
    await db.prepare(
      `INSERT INTO subscriptions (
        subscription_id, tenant_id, plan_code, status, billing_provider,
        monthly_credits_limit, credits_used, allowed_models_json,
        current_period_start, current_period_end
      ) VALUES (
        'sub-acme-1', 'tenant-acme', 'starter', 'active', 'paypal',
        10, 0, '["workers-ai-fast"]',
        '2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z'
      )`,
    ).run();

    const disallowed = await deductCreditsAndRecordUsage(db, {
      tenantId: 'tenant-acme',
      subscriptionId: 'sub-acme-1',
      traceId: 'trace-acme-bad-model',
      callerId: 'tenant:acme',
      modelUsed: 'claude-sonnet-deep',
      creditsToCharge: 4,
    });
    assert.equal(disallowed.ok, false);
    assert.equal(disallowed.code, 'MODEL_NOT_ALLOWED');

    // 4 concurrent deductions of 3 credits against limit 10 -> 3 succeed (9 used), 1 blocked
    const concurrent = await Promise.all([1, 2, 3, 4].map((i) => deductCreditsAndRecordUsage(db, {
      tenantId: 'tenant-acme',
      subscriptionId: 'sub-acme-1',
      traceId: `trace-acme-c${i}`,
      callerId: 'tenant:acme',
      modelUsed: 'workers-ai-fast',
      inputTokens: 100,
      outputTokens: 100,
      creditsToCharge: 3,
      estimatedCostMicroEur: 4,
    })));

    assert.equal(concurrent.filter((r) => r.ok).length, 3);
    const blocked = concurrent.filter((r) => !r.ok);
    assert.equal(blocked.length, 1);
    assert.equal(blocked[0].code, 'QUOTA_EXCEEDED');
    assert.equal(blocked[0].status, 'blocked_quota');

    const subAfter = await db
      .prepare('SELECT credits_used FROM subscriptions WHERE subscription_id = ?1')
      .bind('sub-acme-1')
      .first();
    assert.equal(subAfter.credits_used, 9);

    const ledgerRows = await db
      .prepare('SELECT usage_id FROM usage_ledger WHERE tenant_id = ?1')
      .bind('tenant-acme')
      .all();
    assert.equal(ledgerRows.results.length, 5);
  } finally {
    await mf.dispose();
  }
});

test('d1-commerce verifies HMAC-SHA256 payment webhooks and enforces UNIQUE(provider, external_event_id) idempotency', async () => {
  const { mf, db } = await createCommerceD1();
  try {
    await db.prepare(
      `INSERT INTO tenants (tenant_id, owner_user_id, company_name, contact_email, status, custom_domain, domain_lease_status)
       VALUES ('tenant-beta', 'user-beta', 'Beta Ltd', 'ops@beta.test', 'active', 'beta.auru.space', 'pending')`,
    ).run();
    await db.prepare(
      `INSERT INTO subscriptions (
        subscription_id, tenant_id, plan_code, status, billing_provider,
        monthly_credits_limit, credits_used, current_period_start, current_period_end
      ) VALUES (
        'sub-beta-1', 'tenant-beta', 'pro', 'past_due', 'revolut',
        100, 100, '2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z'
      )`,
    ).run();

    const forgedBody = JSON.stringify({
      externalEventId: 'rev_evt_unified_forged',
      eventType: 'payment.completed',
      tenantId: 'tenant-beta',
      subscriptionId: 'sub-beta-1',
      amountCents: 4900,
      currency: 'EUR',
      creditTopUp: 500,
      domainLeaseDays: 30,
    });
    const badSig = await processPaymentWebhook(db, {
      provider: 'revolut',
      webhookSecret: WEBHOOK_SECRET,
      rawBody: forgedBody,
      signatureHex: '0'.repeat(64),
    });
    assert.equal(badSig.ok, false);
    assert.equal(badSig.code, 'INVALID_SIGNATURE');

    const validBody = JSON.stringify({
      externalEventId: 'rev_evt_unified_valid',
      eventType: 'payment.completed',
      tenantId: 'tenant-beta',
      subscriptionId: 'sub-beta-1',
      amountCents: 4900,
      currency: 'EUR',
      creditTopUp: 500,
      domainLeaseDays: 30,
    });
    const validSig = await hmacSha256Hex(WEBHOOK_SECRET, validBody);

    const first = await processPaymentWebhook(db, {
      provider: 'revolut',
      webhookSecret: WEBHOOK_SECRET,
      rawBody: validBody,
      signatureHex: validSig,
    });
    assert.equal(first.ok, true);
    assert.equal(first.idempotentReplay, false);
    assert.equal(first.appliedCredits, 500);
    assert.equal(first.domainActivated, true);

    const replay = await processPaymentWebhook(db, {
      provider: 'revolut',
      webhookSecret: WEBHOOK_SECRET,
      rawBody: validBody,
      signatureHex: validSig,
    });
    assert.equal(replay.ok, true);
    assert.equal(replay.idempotentReplay, true);

    const sub = await db
      .prepare('SELECT status, monthly_credits_limit FROM subscriptions WHERE subscription_id = ?1')
      .bind('sub-beta-1')
      .first();
    assert.equal(sub.status, 'active');
    assert.equal(sub.monthly_credits_limit, 600);

    const tenant = await db
      .prepare('SELECT domain_lease_status, domain_expires_at FROM tenants WHERE tenant_id = ?1')
      .bind('tenant-beta')
      .first();
    assert.equal(tenant.domain_lease_status, 'active');
    assert.ok(tenant.domain_expires_at);
  } finally {
    await mf.dispose();
  }
});

test('commercial-crypto isolates Root Owner vs Tenant plans and detects AES-256-GCM AAD tampering', async () => {
  const owner = verifyCommercialAccess({ callerId: 'owner:basterix', estimatedCostCredits: 500 });
  assert.equal(owner.allowed, true);
  assert.equal(owner.role, 'ROOT_OWNER');
  assert.equal(owner.chargeCredits, 0);

  const okTenant = verifyCommercialAccess({
    callerId: 'tenant:acme',
    tenant: { tenantId: 'acme', plan: 'starter', status: 'active', monthlyCreditsLimit: 50, creditsUsed: 10 },
    estimatedCostCredits: 5,
    requestedModel: '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
  });
  assert.equal(okTenant.allowed, true);
  assert.equal(okTenant.remainingCredits, 35);

  const wrongModel = verifyCommercialAccess({
    callerId: 'tenant:acme',
    tenant: { tenantId: 'acme', plan: 'starter', status: 'active', monthlyCreditsLimit: 50, creditsUsed: 10 },
    estimatedCostCredits: 5,
    requestedModel: 'gemini-pro',
  });
  assert.equal(wrongModel.allowed, false);
  assert.equal(wrongModel.code, 'MODEL_NOT_IN_PLAN');

  const masterKey = 'vault-master-key-for-unified-unit-test-32+';
  const envelope = await encryptAtRest({ contact: 'owner@auru.space', role: 'owner' }, masterKey, 'owner:basterix');
  assert.equal(envelope.alg, 'AES-256-GCM');
  const plain = await decryptAtRest(envelope, masterKey, 'owner:basterix');
  assert.equal(plain.contact, 'owner@auru.space');
  await assert.rejects(() => decryptAtRest(envelope, masterKey, 'tenant:acme'));
});

test('cognitive-engine Kalman stability filter and repair-state-machine enforce preflight and bounded retries', () => {
  let state = updateNodeKalmanState(null, { latencyMs: 110, ok: true, timestampMs: 1_000_000 });
  assert.ok(state.stabilityScore >= 0.85);

  const ready = evaluateNodePreflight({
    heartbeat: { receivedAt: new Date(1_000_000).toISOString() },
    nodeState: state,
    tool: 'pc.fs_write',
    nowMs: 1_015_000,
  });
  assert.equal(ready.canStart, true);

  for (let i = 0; i < 4; i += 1) {
    state = updateNodeKalmanState(state, { latencyMs: 5000, ok: false, timestampMs: 1_020_000 + i * 1000 });
  }
  const deferred = evaluateNodePreflight({
    heartbeat: { receivedAt: new Date(1_023_000).toISOString() },
    nodeState: state,
    tool: 'pc.fs_write',
    nowMs: 1_025_000,
  });
  assert.equal(deferred.canStart, false);
  assert.equal(deferred.decision, 'DEFER_LOW_STABILITY');

  const verdict = evaluateOrchestrationVerdict(
    { plannerConfidence: 0.9, criticRiskScore: 0.9, criticConcerns: ['Unsafe mutation'] },
    { stabilityScore: 0.95 },
    true,
  );
  assert.equal(verdict.action, 'REJECT_HIGH_RISK');

  // Auth failures escalate immediately (0 repairs)
  const authCtx = createInitialRunContext({ tool: 'pc.fs_read', args: { path: 'README.md' }, nodeStability: 0.9 });
  const authStep = stepRepairStateMachine(authCtx, { ok: false, status: 401, code: 'AUTH_MISMATCH', message: 'Bad HMAC' });
  assert.equal(authStep.shouldExecuteNext, false);
  assert.equal(authStep.ctx.state, 'ESCALATED_TO_OWNER');
  assert.equal(authStep.ctx.repairCount, 0);

  // Timeout repairs cap strictly at MAX_REPAIR_ATTEMPTS (2)
  const timeoutCtx = createInitialRunContext({ tool: 'pc.fs_read', args: { path: 'log.txt', maxChars: 8000 }, nodeStability: 0.9 });
  assert.equal(stepRepairStateMachine(timeoutCtx, { ok: false, status: 504, code: 'DAEMON_TIMEOUT' }).shouldExecuteNext, true);
  assert.equal(stepRepairStateMachine(timeoutCtx, { ok: false, status: 504, code: 'DAEMON_TIMEOUT' }).shouldExecuteNext, true);
  const third = stepRepairStateMachine(timeoutCtx, { ok: false, status: 504, code: 'DAEMON_TIMEOUT' });
  assert.equal(third.shouldExecuteNext, false);
  assert.equal(third.ctx.state, 'ESCALATED_TO_OWNER');
  assert.equal(third.ctx.repairCount, MAX_REPAIR_ATTEMPTS);

  // Mutating tool argument repair requires new approvalId
  const mutCtx = createInitialRunContext({ tool: 'pc.fs_write', args: { path: '/notes.txt', content: 'ok' }, approvalId: 'apr_1', nodeStability: 0.9 });
  const mutStep = stepRepairStateMachine(mutCtx, { ok: false, status: 400, code: 'POLICY_OR_EXEC_ERROR', message: 'Invalid path argument' });
  assert.equal(mutStep.shouldExecuteNext, false);
  assert.equal(mutStep.ctx.requiresNewApproval, true);
  assert.equal(mutStep.ctx.proposedRepairArgs.path, 'notes.txt');
});

test('rebuild-service-client and rebuild-worker-runtime enforce HMAC signatures, anti-cycle hopDepth, and ownerOnly scopes', async () => {
  const echoWorker = createWorker({
    name: 'test-unified-echo',
    cluster: 'core-engine',
    actions: {
      ping: {
        requiredScopes: ['system:read'],
        handler({ input, ctx }) {
          return { pong: true, echo: input.msg ?? null, hopDepth: ctx.hopDepth };
        },
      },
      owner_action: {
        ownerOnly: true,
        requiredScopes: ['owner:approve'],
        handler() {
          return { approved: true };
        },
      },
    },
  });

  const binding = { fetch: (req) => echoWorker.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET }) };
  const ok = await callBoundWorker(
    binding,
    '/internal/execute',
    { action: 'ping', input: { msg: 'hello' } },
    { traceId: 'trace-rt-1', callerId: 'owner:basterix', role: 'owner', scopes: ['system:read'], hopDepth: 0 },
    { secret: INTERNAL_SECRET },
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.data.echo, 'hello');
  assert.equal(ok.data.hopDepth, 1);

  const forged = new Request('https://internal.trinity.local/internal/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Caller-Id': 'owner:basterix' },
    body: JSON.stringify({ action: 'ping', input: {} }),
  });
  const forgedRes = await echoWorker.fetch(forged, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET });
  assert.equal(forgedRes.status, 401);

  const loop = await callBoundWorker(
    { fetch: () => { throw new Error('Should not execute on max hopDepth'); } },
    '/internal/execute',
    { action: 'ping', input: {} },
    { traceId: 'trace-rt-loop', callerId: 'trinity-core', role: 'owner', scopes: ['system:read'], hopDepth: DEFAULT_MAX_HOP_DEPTH },
    { secret: INTERNAL_SECRET },
  );
  assert.equal(loop.ok, false);
  assert.equal(loop.code, 'CYCLE_OR_DEPTH_EXCEEDED');

  const denied = await callBoundWorker(
    binding,
    '/internal/execute',
    { action: 'owner_action', input: {} },
    { traceId: 'trace-rt-member', callerId: 'member-1', role: 'member', scopes: ['owner:approve'] },
    { secret: INTERNAL_SECRET },
  );
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'OWNER_ONLY');
  assert.equal(denied.httpStatus, 403);
});

test('rebuild-tool-catalog aligns with docs/rebuild/fleet-roles.json (78 workers) and enforces mutating approvals', async () => {
  const roles = JSON.parse(await readFile(new URL('../docs/rebuild/fleet-roles.json', import.meta.url), 'utf8'));
  const workerNames = new Set(roles.workers.map((w) => w.name));
  const clusterIds = new Set(roles.clusters.map((c) => c.id));

  assert.equal(roles.workers.length, 78);
  assert.equal(workerNames.size, 78);
  assert.equal(clusterIds.size, 7);
  for (const w of roles.workers) {
    assert.ok(clusterIds.has(w.cluster), `Unknown cluster for ${w.name}`);
    assert.ok(w.role && w.role.length >= 10, `Missing role for ${w.name}`);
  }

  assert.equal(TOOL_CATALOG.length, 31);
  for (const tool of TOOL_CATALOG) {
    assert.ok(workerNames.has(tool.worker), `Tool '${tool.id}' references unknown worker '${tool.worker}'`);
    assert.equal(tool.receiptRequired, true);
    if (tool.mutating && !tool.id.startsWith('profile.approval_')) {
      assert.equal(tool.requiresApproval, true);
    }
  }
  assert.ok(listToolsByDomain('cloud').length >= 5);
  assert.ok(listToolsByDomain('pc').length >= 4);
  assert.equal(getToolDefinition('pc.shell_exec')?.requiresApproval, true);
});

test('rebuild-master-engine integrates D1 billing, Kalman preflight, approval tickets, bounded repair, and AI routing', async () => {
  const { mf, db } = await createCommerceD1();
  try {
    const nowMs = 1_765_700_000_000;
    let toolCalls = 0;

    const mockProfile = createWorker({
      name: 'trinity-profile',
      cluster: 'identity-tools-bridges',
      actions: {
        propose_approval: {
          requiredScopes: ['approval:propose'],
          mutating: true,
          handler({ input }) {
            return { approvalId: 'apr_test_001', status: 'pending', toolId: input.toolId };
          },
        },
      },
    });
    const mockTools = createWorker({
      name: 'trinity-tools',
      cluster: 'identity-tools-bridges',
      actions: {
        invoke_tool: {
          requiredScopes: ['tools:invoke'],
          mutating: true,
          handler({ input }) {
            toolCalls += 1;
            if (toolCalls === 1) {
              throw new WorkerDomainError('DAEMON_TIMEOUT', 'Transient tool timeout', 504);
            }
            return { receipt: { id: 'rcpt_unified_1', toolId: input.toolId, verifiedExecution: true } };
          },
        },
      },
    });
    const mockAi = createWorker({
      name: 'trinity-chat-inference',
      cluster: 'ai-governance-ops',
      actions: {
        route_ai: {
          requiredScopes: ['ai:invoke'],
          handler({ input }) {
            return {
              kind: 'generated-text',
              text: `Echo: ${input.prompt}`,
              actionReceipts: [],
              billing: { creditsCharged: 0 },
            };
          },
        },
      },
    });

    const env = {
      DB: db,
      INTERNAL_SIGNING_SECRET: INTERNAL_SECRET,
      __NOW_MS: nowMs,
      PROFILE_SERVICE: { fetch: (req) => mockProfile.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET, __NOW_MS: nowMs }) },
      TOOLS_SERVICE: { fetch: (req) => mockTools.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET, __NOW_MS: nowMs }) },
      AI_SERVICE: { fetch: (req) => mockAi.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET, __NOW_MS: nowMs }) },
    };

    // 1. Tenant blocked from host PC tools
    const tenantPc = await executeMasterPipeline(env, {
      traceId: 'trace-master-1',
      callerId: 'tenant:acme',
      tenantId: 'tenant-acme',
      scopes: ['pc:fs:read'],
      explicitToolCall: { tool: 'pc.fs_read', args: { path: 'README.md' } },
    });
    assert.equal(tenantPc.ok, false);
    assert.equal(tenantPc.stage, 'ESCALATED_TO_OWNER');

    // 2. Unknown tenant blocked by D1 billing for cloud automation step
    const tenantBlocked = await executeMasterPipeline(env, {
      traceId: 'trace-master-2',
      callerId: 'tenant:missing',
      tenantId: 'tenant-missing',
      scopes: ['tools:invoke', 'web:read'],
      explicitToolCall: { tool: 'cloud.web_read', args: { url: 'https://example.com' } },
    });
    assert.equal(tenantBlocked.ok, false);
    assert.equal(tenantBlocked.stage, 'BLOCKED_BILLING');

    // 3. Unstable PC node defers mutating tool
    const deferred = await executeMasterPipeline(env, {
      traceId: 'trace-master-3',
      callerId: 'owner:basterix',
      scopes: ['pc:fs:write', 'approval:propose'],
      nodeHeartbeat: { receivedAt: new Date(nowMs - 5_000).toISOString() },
      nodeKalmanState: { estimatedLatencyMs: 3000, stabilityScore: 0.4 },
      explicitToolCall: { tool: 'pc.fs_write', args: { path: 'note.txt', content: 'hi' } },
    });
    assert.equal(deferred.ok, false);
    assert.equal(deferred.stage, 'DEFERRED_NODE_UNSTABLE');

    // 4. Stable mutating PC tool without approvalId generates pending approval ticket
    const pending = await executeMasterPipeline(env, {
      traceId: 'trace-master-4',
      callerId: 'owner:basterix',
      scopes: ['pc:fs:write', 'approval:propose'],
      nodeHeartbeat: { receivedAt: new Date(nowMs - 5_000).toISOString() },
      nodeKalmanState: { estimatedLatencyMs: 100, stabilityScore: 0.92 },
      explicitToolCall: { tool: 'pc.fs_write', args: { path: 'note.txt', content: 'hi' } },
    });
    assert.equal(pending.ok, true);
    assert.equal(pending.stage, 'AWAITING_OWNER_APPROVAL');
    assert.equal(pending.approvalTicket.status, 'pending');

    // 5. Read-only tool recovers after 1 transient timeout via bounded repair
    const repaired = await executeMasterPipeline(env, {
      traceId: 'trace-master-5',
      callerId: 'owner:basterix',
      scopes: ['tools:invoke', 'web:read'],
      explicitToolCall: { tool: 'cloud.web_read', args: { url: 'https://example.com' } },
    });
    assert.equal(repaired.ok, true);
    assert.equal(repaired.stage, 'COMPLETED_TOOL');
    assert.equal(repaired.metrics.repairAttempts, 1);

    // 6. Owner AI route succeeds through signed AI_SERVICE
    const aiOut = await executeMasterPipeline(env, {
      traceId: 'trace-master-6',
      callerId: 'owner:basterix',
      scopes: ['ai:invoke'],
      intent: 'Check status',
    });
    assert.equal(aiOut.ok, true);
    assert.equal(aiOut.stage, 'COMPLETED_AI');
    assert.equal(aiOut.data.text, 'Echo: Check status');
  } finally {
    await mf.dispose();
  }
});
