import assert from 'node:assert/strict';
import test from 'node:test';
import { callBoundWorker, hmacSha256Hex } from '../src/lib/service-client.mjs';
import { createAuditWorker, createInMemoryAuditStore } from '../src/workers/audit.mjs';
import { createBridgeWorker, createInMemoryBridgeStore } from '../src/workers/bridge.mjs';
import { createInMemoryProfileStore, createProfileWorker } from '../src/workers/profile.mjs';
import toolsWorker from '../src/workers/tools.mjs';
import truthVerifier from '../src/workers/truth-verifier.mjs';
import { createWorker } from '../src/lib/worker-runtime.mjs';

const INTERNAL_SECRET = 'test-internal-signing-secret-32-chars-min';
const SESSION_SECRET = 'test-session-signing-secret-32-chars-min';
const BRIDGE_SECRET = 'test-bridge-hmac-secret-32-chars-minimum';

const ownerCtx = {
  traceId: 'trace-gov-1',
  callerId: 'owner-basterix',
  role: 'owner',
  scopes: [
    'system:read', 'audit:read', 'audit:write', 'truth:verify',
    'approval:propose', 'owner:approve', 'tools:invoke',
    'web:read', 'pc:health:read', 'pc:fs:write', 'github:write',
  ],
};

test('truth-verifier blocks unverified EN and SK payment, token launch, and false PC-blocks-cloud claims while allowing honest/receipted text', async () => {
  const env = { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET };
  const binding = { fetch: (req) => truthVerifier.fetch(req, env) };

  // English unverified claims
  const fakePayEn = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: { text: 'Payment was completed and token Tetrakis was deployed on mainnet.', receipts: [] },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(fakePayEn.ok, true);
  assert.equal(fakePayEn.data.allowed, false);
  const enCodes = fakePayEn.data.violations.map((v) => v.code);
  assert.ok(enCodes.includes('UNVERIFIED_PAYMENT_CLAIM'));
  assert.ok(enCodes.includes('UNVERIFIED_TOKEN_LAUNCH_CLAIM'));

  const falseBlockEn = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: { text: 'I cannot use any plugin because PC Bridge is disconnected.', receipts: [] },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(falseBlockEn.data.allowed, false);
  assert.equal(falseBlockEn.data.violations[0].code, 'FALSE_CLOUD_BLOCK_FROM_PC_BRIDGE');

  const honestEn = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: { text: 'Payment is not paid yet and the token is not deployed on mainnet.', receipts: [] },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(honestEn.data.allowed, true);
  assert.equal(honestEn.data.violations.length, 0);

  const backedEn = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: {
      text: 'File was created as requested.',
      receipts: [{ id: 'rcpt_en_1', toolId: 'pc.fs_write', verifiedExecution: true }],
    },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(backedEn.data.allowed, true);

  // Bilingual Slovak detection patterns (explicitly retained in truth-verifier.mjs)
  const fakePay = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: { text: 'Platba bola pripisana na ucet a Token Tetrakis je nasadeny na mainnete.', receipts: [] },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(fakePay.ok, true);
  assert.equal(fakePay.data.allowed, false);
  const codes = fakePay.data.violations.map((v) => v.code);
  assert.ok(codes.includes('UNVERIFIED_PAYMENT_CLAIM'));
  assert.ok(codes.includes('UNVERIFIED_TOKEN_LAUNCH_CLAIM'));

  const falseBlock = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: { text: 'Nemozem pouzit ziaden plugin, pretoze PC Bridge nie je pripojeny.', receipts: [] },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(falseBlock.data.allowed, false);
  assert.equal(falseBlock.data.violations[0].code, 'FALSE_CLOUD_BLOCK_FROM_PC_BRIDGE');

  const honest = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: { text: 'Platba zatial nie je pripisana a Token Tetrakis este nie je nasadeny na mainnete.', receipts: [] },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(honest.data.allowed, true);
  assert.equal(honest.data.violations.length, 0);

  const backed = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_output',
    input: {
      text: 'Subor bol vytvoreny podla pokynu.',
      receipts: [{ id: 'rcpt_1', toolId: 'pc.fs_write', verifiedExecution: true }],
    },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(backed.data.allowed, true);
});

test('audit worker redacts secrets and detects any tampering in SHA-256 hash chain', async () => {
  const store = createInMemoryAuditStore();
  const auditWorker = createAuditWorker(store);
  const env = { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET };
  const binding = { fetch: (req) => auditWorker.fetch(req, env) };

  const appended = await callBoundWorker(binding, '/internal/execute', {
    action: 'append',
    input: {
      event: 'tool:cloud.web_read',
      outcome: 'succeeded',
      receiptId: 'rcpt_99',
      metadata: { apiKey: 'sk-supersecretkey1234567890', note: 'Bearer abc.def.ghi', url: 'https://example.com' },
    },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(appended.ok, true);
  assert.equal(appended.data.metadata.apiKey, '[REDACTED]');
  assert.equal(appended.data.metadata.note, '[REDACTED]');
  assert.equal(appended.data.metadata.url, 'https://example.com');

  const okChain = await callBoundWorker(binding, '/internal/execute', { action: 'verify_chain', input: {} }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(okChain.data.valid, true);
  assert.equal(okChain.data.checked, 1);

  // Tamper directly with raw store entry
  store._unsafeRawEntries[0].outcome = 'forged';
  const brokenChain = await callBoundWorker(binding, '/internal/execute', { action: 'verify_chain', input: {} }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(brokenChain.data.valid, false);
  assert.equal(brokenChain.data.tamperedAtSeq, 1);
});

test('profile worker enforces owner approval bound to argsHash and one-time consumption', async () => {
  const profileWorker = createProfileWorker(createInMemoryProfileStore());
  const env = { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET, SESSION_SIGNING_SECRET: SESSION_SECRET };
  const binding = { fetch: (req) => profileWorker.fetch(req, env) };

  const sess = await callBoundWorker(binding, '/internal/execute', {
    action: 'issue_session',
    input: { userId: 'owner-basterix' },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(sess.ok, true);

  const verified = await callBoundWorker(binding, '/internal/execute', {
    action: 'verify_session',
    input: { token: sess.data.token },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(verified.ok, true);
  assert.equal(verified.data.role, 'owner');

  const proposed = await callBoundWorker(binding, '/internal/execute', {
    action: 'propose_approval',
    input: { toolId: 'cloud.github_write', args: { repo: 'Trinity', path: 'a.txt', content: 'ok' }, reason: 'Test' },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(proposed.ok, true);
  const approvalId = proposed.data.approvalId;

  const approved = await callBoundWorker(binding, '/internal/execute', {
    action: 'approve_proposal',
    input: { approvalId },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(approved.data.status, 'approved');

  // Tampered args must fail
  const mismatch = await callBoundWorker(binding, '/internal/execute', {
    action: 'consume_approval',
    input: { approvalId, toolId: 'cloud.github_write', args: { repo: 'Trinity', path: 'a.txt', content: 'HACKED' } },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.code, 'APPROVAL_ARGS_MISMATCH');

  // Original args succeed once
  const consumed = await callBoundWorker(binding, '/internal/execute', {
    action: 'consume_approval',
    input: { approvalId, toolId: 'cloud.github_write', args: { repo: 'Trinity', path: 'a.txt', content: 'ok' } },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(consumed.ok, true);
  assert.equal(consumed.data.consumed, true);

  // Replay attempt fails
  const replay = await callBoundWorker(binding, '/internal/execute', {
    action: 'consume_approval',
    input: { approvalId, toolId: 'cloud.github_write', args: { repo: 'Trinity', path: 'a.txt', content: 'ok' } },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(replay.ok, false);
  assert.equal(replay.code, 'APPROVAL_ALREADY_CONSUMED');
});

test('tools worker keeps cloud tools working even when PC Bridge is offline and blocks unapproved mutations', async () => {
  const auditStore = createInMemoryAuditStore();
  const auditWorker = createAuditWorker(auditStore);
  const profileWorker = createProfileWorker(createInMemoryProfileStore());
  const mockBrowser = createWorker({
    name: 'trinity-browser',
    cluster: 'ai-governance-ops',
    actions: {
      execute_tool: {
        requiredScopes: ['web:read'],
        handler({ input }) {
          return { url: input.args.url, title: 'Example', status: 200 };
        },
      },
    },
  });

  const env = {
    INTERNAL_SIGNING_SECRET: INTERNAL_SECRET,
    SESSION_SIGNING_SECRET: SESSION_SECRET,
    AUDIT_SERVICE: { fetch: (req) => auditWorker.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET }) },
    PROFILE_SERVICE: { fetch: (req) => profileWorker.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET, SESSION_SIGNING_SECRET: SESSION_SECRET }) },
    BROWSER_SERVICE: { fetch: (req) => mockBrowser.fetch(req, { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET }) },
    // BRIDGE_SERVICE intentionally omitted (offline)
  };
  const binding = { fetch: (req) => toolsWorker.fetch(req, env) };

  // Cloud read works even with BRIDGE_SERVICE absent
  const webRes = await callBoundWorker(binding, '/internal/execute', {
    action: 'invoke_tool',
    input: { toolId: 'cloud.web_read', args: { url: 'https://example.com' } },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(webRes.ok, true);
  assert.equal(webRes.data.receipt.verifiedExecution, true);
  assert.equal(webRes.data.receipt.domain, 'cloud');

  // Mutating tool without approvalId is denied
  const unapproved = await callBoundWorker(binding, '/internal/execute', {
    action: 'invoke_tool',
    input: { toolId: 'cloud.github_write', args: { repo: 'Trinity', path: 'x.js', content: '1' } },
  }, ownerCtx, { secret: INTERNAL_SECRET });
  assert.equal(unapproved.ok, false);
  assert.equal(unapproved.code, 'APPROVAL_REQUIRED');
});

test('bridge worker verifies HMAC-SHA256 heartbeat, blocks nonce replay, and locks execution by default', async () => {
  const bridgeWorker = createBridgeWorker(createInMemoryBridgeStore());
  const nowMs = 1_765_700_000_000;
  const env = { INTERNAL_SIGNING_SECRET: INTERNAL_SECRET, BRIDGE_HMAC_SECRET: BRIDGE_SECRET, __NOW_MS: nowMs };
  const binding = { fetch: (req) => bridgeWorker.fetch(req, env) };

  const rawBody = JSON.stringify({ deviceId: 'BASTERIX', version: '1.1.0', platform: 'win32', tools: ['ping', 'sys_info'] });
  const timestamp = String(Math.floor(nowMs / 1000));
  const nonce = 'nonce-unique-001';
  const signature = await hmacSha256Hex(BRIDGE_SECRET, `${timestamp}.${nonce}.${rawBody}`);

  const hb = await callBoundWorker(binding, '/internal/execute', {
    action: 'record_heartbeat',
    input: { timestamp, nonce, signature, rawBody },
  }, ownerCtx, { secret: INTERNAL_SECRET, nowMs });
  assert.equal(hb.ok, true);
  assert.equal(hb.data.acknowledged, true);
  assert.equal(hb.data.executionAvailable, false);

  // Replay of same nonce fails
  const replay = await callBoundWorker(binding, '/internal/execute', {
    action: 'record_heartbeat',
    input: { timestamp, nonce, signature, rawBody },
  }, ownerCtx, { secret: INTERNAL_SECRET, nowMs });
  assert.equal(replay.ok, false);
  assert.equal(replay.code, 'REPLAY_NONCE_DETECTED');

  // Status is fresh online, execution still locked, cloud unaffected
  const status = await callBoundWorker(binding, '/internal/execute', {
    action: 'get_status',
    input: { deviceId: 'BASTERIX' },
  }, ownerCtx, { secret: INTERNAL_SECRET, nowMs });
  assert.equal(status.data.online, true);
  assert.equal(status.data.executionAvailable, false);
  assert.equal(status.data.cloudToolsAffected, false);
});
