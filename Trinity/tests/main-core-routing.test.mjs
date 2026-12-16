import test from 'node:test';
import assert from 'node:assert/strict';
import { forwardProductionCore } from '../src/main-core-routing.mjs';

test('main gateway preserves the original host, body and Access header', async () => {
  const request = new Request('https://auru.space/api/chat?test=1', {
    method: 'POST',
    headers: { origin: 'https://auru.space', 'cf-access-jwt-assertion': 'synthetic-only' },
    body: '{"message":"Hello"}',
  });
  const response = await forwardProductionCore(request, { REBUILD_PORTAL_CORE: {
    async fetch(input) {
      assert.equal(input, request);
      assert.equal(input.headers.get('cf-access-jwt-assertion'), 'synthetic-only');
      assert.equal(await input.text(), '{"message":"Hello"}');
      return new Response('protected', { status: 403 });
    },
  }});
  assert.equal(response.status, 403);
  assert.equal(await response.text(), 'protected');
});

test('only the four exact existing apex routes and unrelated hosts stay local', async () => {
  for (const path of ['/health', '/ready', '/mcp', '/connect/meta']) {
    assert.equal(await forwardProductionCore(new Request('https://auru.space' + path), {}), null);
  }
  for (const host of ['auru.dev', 'browser.auru.space', 'local.invalid']) {
    assert.equal(await forwardProductionCore(new Request('https://' + host + '/'), {}), null);
  }
  for (const path of ['/', '/mcp/', '/api/tools/execute', '/%6dcp']) {
    const response = await forwardProductionCore(new Request('https://auru.space' + path), {});
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('a provider exception fails closed rather than exposing the legacy router', async () => {
  const response = await forwardProductionCore(new Request('https://auru.space/'), {
    REBUILD_PORTAL_CORE: { fetch() { throw new Error('private-error'); } },
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'trinity-core-unavailable' });
});
