import test from 'node:test';
import assert from 'node:assert/strict';
import gateway from '../src/workspace-gateway.mjs';

const request = () => new Request('https://gateway.test/ready/worker-bindings');
const reachable = { fetch: async () => new Response(null, { status: 204 }) };
const bindings = (overrides = {}) => ({
  HEALTH_SERVICE: reachable,
  CHAT_INFERENCE_SERVICE: reachable,
  AI_INFERENCE_SERVICE: reachable,
  ...overrides,
});

test('readiness treats the two chat aliases as independent dependencies', async () => {
  const response = await gateway.fetch(request(), bindings({
    AI_INFERENCE_SERVICE: { fetch: async () => new Response('not ready', { status: 200 }) },
  }));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    scope: 'worker-connectivity',
    dependencies: { health: 'reachable', chat: 'reachable', legacyChat: 'unavailable' },
    inferenceVerified: false,
  });
});

test('a failed chat fetch is reported without exposing downstream details', async () => {
  const response = await gateway.fetch(request(), bindings({
    CHAT_INFERENCE_SERVICE: { fetch: async () => { throw new Error('test-only internal detail'); } },
  }));
  assert.equal(response.status, 503);
  const result = await response.text();
  assert.equal(JSON.parse(result).dependencies.chat, 'unavailable');
  assert.doesNotMatch(result, /test-only internal detail/);
});

test('a hung health fetch is aborted and never reported ready', { timeout: 5000 }, async () => {
  let signal;
  const response = await gateway.fetch(request(), bindings({
    HEALTH_SERVICE: { fetch: (downstream) => {
      signal = downstream.signal;
      return new Promise(() => {});
    } },
  }));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).dependencies.health, 'unavailable');
  assert.equal(signal?.aborted, true);
});