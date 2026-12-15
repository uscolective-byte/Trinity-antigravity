import assert from 'node:assert/strict';
import test from 'node:test';
import { callBoundWorker, DEFAULT_MAX_HOP_DEPTH } from '../src/lib/service-client.mjs';
import { createWorker } from '../src/lib/worker-runtime.mjs';

const TEST_SECRET = 'test-internal-signing-secret-32-chars-min';

const echoWorker = createWorker({
  name: 'test-echo',
  cluster: 'core-engine',
  actions: {
    ping: {
      requiredScopes: ['system:read'],
      handler({ input, ctx }) {
        return { pong: true, echo: input.msg ?? null, callerId: ctx.callerId, hopDepth: ctx.hopDepth };
      },
    },
    owner_action: {
      ownerOnly: true,
      requiredScopes: ['owner:approve'],
      handler() {
        return { ok: true };
      },
    },
  },
});

test('callBoundWorker succeeds with HMAC-signed internal context and increments hopDepth', async () => {
  const res = await callBoundWorker(
    { fetch: (req) => echoWorker.fetch(req, { INTERNAL_SIGNING_SECRET: TEST_SECRET }) },
    '/internal/execute',
    { action: 'ping', input: { msg: 'hello' } },
    { traceId: 'trace-1', callerId: 'owner:basterix', role: 'owner', scopes: ['system:read'], hopDepth: 0 },
    { secret: TEST_SECRET },
  );

  assert.equal(res.ok, true);
  assert.equal(res.traceId, 'trace-1');
  assert.equal(res.data.pong, true);
  assert.equal(res.data.echo, 'hello');
  assert.equal(res.data.hopDepth, 1);
});

test('worker-runtime rejects unsigned or forged HTTP headers fail-closed (401)', async () => {
  const forged = new Request('https://internal.trinity.local/internal/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Caller-Id': 'owner:basterix',
      'X-Caller-Scopes': '*',
      'X-Trace-Id': 'trace-forged',
    },
    body: JSON.stringify({ action: 'ping', input: {} }),
  });

  const res = await echoWorker.fetch(forged, { INTERNAL_SIGNING_SECRET: TEST_SECRET });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.code, 'MISSING_INTERNAL_SIGNATURE');
});

test('callBoundWorker blocks circular calls exceeding maxHopDepth', async () => {
  const res = await callBoundWorker(
    { fetch: () => { throw new Error('Should not have been invoked'); } },
    '/internal/execute',
    { action: 'ping', input: {} },
    { traceId: 'trace-loop', callerId: 'trinity-core', role: 'owner', scopes: ['system:read'], hopDepth: DEFAULT_MAX_HOP_DEPTH },
    { secret: TEST_SECRET },
  );

  assert.equal(res.ok, false);
  assert.equal(res.code, 'CYCLE_OR_DEPTH_EXCEEDED');
});

test('worker-runtime enforces ownerOnly and requiredScopes', async () => {
  const res = await callBoundWorker(
    { fetch: (req) => echoWorker.fetch(req, { INTERNAL_SIGNING_SECRET: TEST_SECRET }) },
    '/internal/execute',
    { action: 'owner_action', input: {} },
    { traceId: 'trace-member', callerId: 'member-1', role: 'member', scopes: ['owner:approve'] },
    { secret: TEST_SECRET },
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, 'OWNER_ONLY');
  assert.equal(res.httpStatus, 403);
});
