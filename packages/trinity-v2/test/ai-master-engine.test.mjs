import assert from 'node:assert/strict';
import test from 'node:test';
import { executeMasterPipeline } from '../src/lib/master-engine.mjs';
import { callBoundWorker } from '../src/lib/service-client.mjs';
import aiRouterWorker, { classifyTaskTier, selectModelProfile } from '../src/workers/ai-router.mjs';
import { createInMemoryProfileStore, createProfileWorker } from '../src/workers/profile.mjs';

const INTERNAL_SECRET = 'test-internal-signing-secret-32-chars-min';
const SESSION_SECRET = 'test-session-signing-secret-32-chars-min';

test('ai-router classifies task tiers, calls real Workers AI binding, and returns micro-EUR billing without action receipts', async () => {
  assert.equal(classifyTaskTier({ prompt: 'Hello' }), 'fast');
  assert.equal(classifyTaskTier({ prompt: 'Write a SQL schema for subscriptions' }), 'balanced');
  assert.equal(classifyTaskTier({ prompt: 'Audit the multi-agent architecture and state machine' }), 'deep');
  assert.equal(selectModelProfile('deep', ['workers-ai-fast']).key, 'workers-ai-fast');

  const env = {
    INTERNAL_SIGNING_SECRET: INTERNAL_SECRET,
    AI: {
      async run(model, opts) {
        assert.equal(model, '@cf/meta/llama-3.1-8b-instruct-fp8-fast');
        assert.ok(Array.isArray(opts.messages));
        return { response: 'Verified fast tier answer.' };
      },
    },
  };

  const res = await callBoundWorker(
    { fetch: (req) => aiRouterWorker.fetch(req, env) },
    '/internal/execute',
    { action: 'route_ai', input: { prompt: 'Quick status question', preferredTier: 'fast' } },
    { traceId: 'trace-ai-1', callerId: 'owner:basterix', role: 'owner', scopes: ['ai:invoke'] },
    { secret: INTERNAL_SECRET },
  );

  assert.equal(res.ok, true);
  assert.equal(res.data.kind, 'generated-text');
  assert.deepEqual(res.data.actionReceipts, []);
  assert.equal(res.data.text, 'Verified fast tier answer.');
  assert.equal(res.data.providerUsed, 'workers-ai');
  assert.ok(res.data.billing.creditsCharged >= 1);
});

test('master-engine blocks tenant PC access, defers unstable PC mutations, creates approval tickets, and routes AI', async () => {
  const profileWorker = createProfileWorker(createInMemoryProfileStore());
  const nowMs = 1_765_700_000_000;
  const aiEnv = {
    INTERNAL_SIGNING_SECRET: INTERNAL_SECRET,
    __NOW_MS: nowMs,
    AI: { async run() { return { response: 'Clean AI response' }; } },
  };
  const profileEnv = {
    INTERNAL_SIGNING_SECRET: INTERNAL_SECRET,
    SESSION_SIGNING_SECRET: SESSION_SECRET,
    __NOW_MS: nowMs,
  };
  const env = {
    INTERNAL_SIGNING_SECRET: INTERNAL_SECRET,
    __NOW_MS: nowMs,
    AI_SERVICE: { fetch: (req) => aiRouterWorker.fetch(req, aiEnv) },
    PROFILE_SERVICE: { fetch: (req) => profileWorker.fetch(req, profileEnv) },
  };

  // 1. Tenant blocked from accessing owner PC node
  const tenantPc = await executeMasterPipeline(env, {
    traceId: 'trace-m1',
    callerId: 'tenant:acme',
    tenantId: 'tenant-acme',
    scopes: ['pc:fs:read'],
    intent: 'Read host PC file',
    explicitToolCall: { tool: 'pc.fs_read', args: { path: 'README.md' } },
  });
  assert.equal(tenantPc.ok, false);
  assert.equal(tenantPc.stage, 'ESCALATED_TO_OWNER');

  // 2. Owner mutating PC tool deferred when node stability is below 0.65
  const unstable = await executeMasterPipeline(env, {
    traceId: 'trace-m2',
    callerId: 'owner:basterix',
    scopes: ['pc:fs:write', 'approval:propose'],
    intent: 'Write file',
    nodeHeartbeat: { receivedAt: new Date(nowMs - 5_000).toISOString() },
    nodeKalmanState: { estimatedLatencyMs: 3200, stabilityScore: 0.42 },
    explicitToolCall: { tool: 'pc.fs_write', args: { path: 'note.txt', content: 'hi' } },
  });
  assert.equal(unstable.ok, false);
  assert.equal(unstable.stage, 'DEFERRED_NODE_UNSTABLE');

  // 3. Owner mutating PC tool on stable node without approvalId generates pending approval ticket
  const pending = await executeMasterPipeline(env, {
    traceId: 'trace-m3',
    callerId: 'owner:basterix',
    scopes: ['pc:fs:write', 'approval:propose'],
    intent: 'Write file',
    nodeHeartbeat: { receivedAt: new Date(nowMs - 5_000).toISOString() },
    nodeKalmanState: { estimatedLatencyMs: 120, stabilityScore: 0.92 },
    explicitToolCall: { tool: 'pc.fs_write', args: { path: 'note.txt', content: 'hi' } },
  });
  assert.equal(pending.ok, true);
  assert.equal(pending.stage, 'AWAITING_OWNER_APPROVAL');
  assert.equal(pending.approvalTicket.status, 'pending');
  assert.equal(pending.approvalTicket.toolId, 'pc.fs_write');

  // 4. Owner AI query succeeds through AI_SERVICE
  const aiResult = await executeMasterPipeline(env, {
    traceId: 'trace-m4',
    callerId: 'owner:basterix',
    scopes: ['ai:invoke'],
    intent: 'Say hello briefly',
    preferredTier: 'fast',
  });
  assert.equal(aiResult.ok, true);
  assert.equal(aiResult.stage, 'COMPLETED_AI');
  assert.equal(aiResult.data.text, 'Clean AI response');
});
