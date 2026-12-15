import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';

const base = 'http://127.0.0.1:8798';
const env = { REBUILD_MODE: 'local-training' };
const request = (path, init = {}, bindings = env) => worker.fetch(new Request(base + path, init), bindings);
const post = (body, extra = {}) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: base, ...extra },
  body: JSON.stringify(body),
});

test('main rebuild entry never serves a live domain or an unset environment', async () => {
  for (const host of ['https://auru.space', 'https://auru.dev', 'https://training.workers.dev']) {
    assert.equal((await worker.fetch(new Request(host), env)).status, 404);
  }
  assert.equal((await request('/', {}, {})).status, 404);
});

test('new home, client script, health and four lessons work through one entry', async () => {
  const page = await request('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await page.text(), /Lokálny tréning bez starej pamäte/);
  const script = await request('/assets/chat.js');
  assert.match(script.headers.get('content-type'), /javascript/);
  assert.match(await script.text(), /textContent/);
  for (const id of ['identity', 'truth', 'tools', 'hustle']) {
    assert.equal((await request('/learn/' + id)).status, 200);
  }
  assert.equal((await request('/learn/unknown')).status, 404);
  const status = await (await request('/health')).json();
  assert.equal(status.executionAvailable, false);
  assert.equal(status.status, 'ok');
});

test('capabilities separates catalog from verified action capability', async () => {
  const result = await (await request('/api/capabilities')).json();
  assert.equal(result.profile.memoryImported, false);
  assert.equal(result.profile.liveExecution, false);
  assert.ok(result.profile.catalog.every(({ state }) => state === 'catalog-only'));
  assert.deepEqual(result.actionReceipts, []);
  for (const path of ['/execute', '/api/bridge/status', '/auth/google/start', '/internal/core-v2/request']) {
    assert.equal((await request(path)).status, 404);
  }
});

test('chat rejects foreign origins, unsupported requests and large bodies', async () => {
  assert.equal((await request('/api/chat')).status, 405);
  assert.equal((await request('/api/chat', post({ message: 'Ahoj' }, { origin: 'https://elsewhere.test' }))).status, 403);
  assert.equal((await request('/api/chat', post({ message: 'Ahoj' }, { 'content-type': 'text/plain' }))).status, 415);
  assert.equal((await request('/api/chat', post({ message: 'Ahoj', kind: 'execute' }))).status, 400);
  assert.equal((await request('/api/chat', post({ message: 'x'.repeat(16_400) }))).status, 413);
});

test('chat reports missing model and blocks unverified completion text from a provider fixture', async () => {
  const input = post({ message: 'Ahoj' });
  assert.equal((await request('/api/chat', input)).status, 503);
  const ai = (response) => ({ ...env, CHAT_MODEL: '@cf/test/model', AI: { run: async () => ({ response }) } });
  const reply = await request('/api/chat', input, ai('Ahoj, som Trinity.'));
  assert.equal(reply.status, 200);
  assert.deepEqual(await reply.json(), {
    status: 'generated-text', text: 'Ahoj, som Trinity.', verifiedAction: false, actionReceipts: [],
  });
  const blocked = await request('/api/chat', input, ai('E-mail bol odoslaný.'));
  assert.equal(blocked.status, 503);
  assert.deepEqual(await blocked.json(), { status: 'chat-unavailable', actionReceipts: [] });
});
