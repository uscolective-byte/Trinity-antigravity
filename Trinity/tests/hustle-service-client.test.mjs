import test from 'node:test';
import assert from 'node:assert/strict';
import { callPrivateHustleJson } from '../src/hustle-service-client.js';

test('missing binding and unexpected path fail closed', async () => {
  await assert.rejects(callPrivateHustleJson({}, '/health'), /HUSTLE_BINDING_MISSING/);
  await assert.rejects(callPrivateHustleJson({ fetch() {} }, '/other'), /Invalid internal/);
});

test('hard deadline also applies to an unresponsive binding and never retries POST', async () => {
  let calls = 0, signal;
  await assert.rejects(callPrivateHustleJson({ fetch(_url, init) {
    calls++; signal = init.signal; return new Promise(() => {});
  } }, '/run', { method: 'POST', payload: {}, timeoutMs: 15 }), /HUSTLE_REQUEST_TIMEOUT/);
  assert.equal(calls, 1);
  assert.equal(signal.aborted, true);
});

test('response JSON is bounded by the same deadline', async () => {
  await assert.rejects(callPrivateHustleJson({ fetch: async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) }) }, '/health', { timeoutMs: 15 }), /HUSTLE_REQUEST_TIMEOUT/);
});

test('HTTP error stays an error and body is not exposed or retried', async () => {
  let calls = 0;
  const result = await callPrivateHustleJson({ fetch: async () => { calls++; return new Response('private error', { status: 503 }); } }, '/run', { method: 'POST', payload: {} });
  assert.deepEqual(result, { ok: false, status: 503, body: null });
  assert.equal(calls, 1);
});

test('real response shape is preserved and request is restricted to fixed internal origin', async () => {
  const result = await callPrivateHustleJson({ fetch: async (url, init) => {
    assert.equal(url, 'https://scout.internal/discover');
    assert.equal(init.redirect, 'manual');
    assert.equal(init.body, '{"category":"cafes"}');
    return Response.json({ ok: true, businesses: [] });
  } }, '/discover', { origin: 'https://scout.internal', method: 'POST', payload: { category: 'cafes' } });
  assert.equal(result.ok, true);
  assert.deepEqual(result.body.businesses, []);
});

test('redirect responses are rejected without following or retrying', async () => {
  let calls = 0;
  const result = await callPrivateHustleJson({ fetch: async (_url, init) => {
    calls += 1;
    assert.equal(init.redirect, 'manual');
    return new Response(null, { status: 302, headers: { Location: 'https://external.example' } });
  } }, '/health');
  assert.deepEqual(result, { ok: false, status: 302, body: null });
  assert.equal(calls, 1);
});
