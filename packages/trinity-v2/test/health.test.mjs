import { test } from 'node:test';
import assert from 'node:assert/strict';
import gateway from '../src/gateway.mjs';
import health from '../src/health.mjs';

const request = (path = '/health', init) => new Request('https://test.invalid' + path, init);
test('success from the health Worker through the gateway', async () => {
  const result = await gateway.fetch(request(), { HEALTH_SERVICE: health });
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { status: 'ok', scope: 'health-service' });
});
test('missing binding gives 503, not readiness', async () => {
  assert.equal((await gateway.fetch(request(), {})).status, 503);
});
test('unexpected downstream response gives 503 without leaking details', async () => {
  const result = await gateway.fetch(request(), {
    HEALTH_SERVICE: { fetch: () => new Response('private failure', { status: 500 }) },
  });
  assert.equal(result.status, 503);
  assert.doesNotMatch(await result.text(), /private/);
});
test('a thrown dependency error gives 503', async () => {
  assert.equal((await gateway.fetch(request(), { HEALTH_SERVICE: {
    fetch: () => { throw Error('upstream failure'); },
  }})).status, 503);
});
test('unknown paths and writes never call the internal service', async () => {
  const env = { HEALTH_SERVICE: { fetch: () => assert.fail('Unexpected internal call') }};
  assert.equal((await gateway.fetch(request('/any'), env)).status, 404);
  assert.equal((await gateway.fetch(request('/health', { method: 'POST' }), env)).status, 405);
});
test('fixed path and no incoming auth or query forwarded', async () => {
  const result = await gateway.fetch(request('/health?url=https://example.com', {
    headers: { Authorization: 'Bearer fixture-only' },
  }), { HEALTH_SERVICE: { fetch: (r) => {
    assert.equal(r.url, 'https://health.internal/health');
    assert.equal(r.headers.has('authorization'), false);
    return health.fetch(r);
  }}});
  assert.equal(result.status, 200);
});
test('the downstream health endpoint rejects writes and unknown paths', async () => {
  assert.equal(health.fetch(request('/health', { method: 'POST' })).status, 405);
  assert.equal(health.fetch(request('/health/admin')).status, 404);
});
test('timeout stops waiting and reports unavailability', async () => {
  const result = await gateway.fetch(request(), { HEALTH_SERVICE: {
    fetch: () => new Promise(() => {}),
  }});
  assert.equal(result.status, 503);
});
