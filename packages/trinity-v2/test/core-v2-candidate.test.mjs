import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
const root = new URL('../', import.meta.url);
const mainModule = 'src/workers/core-v2-candidate.mjs';
const paths = [mainModule, 'src/lib/trinity-core-v2.mjs', 'src/lib/advisory-planner.mjs', 'src/chat-inference.mjs'];
const modules = Object.fromEntries(await Promise.all(paths.map(async (path) =>
  [path, { type: 'esm', contents: await readFile(new URL(path, root), 'utf8') }],
)));
const name = 'trinity-core-v2-candidate-test';
const mf = new Miniflare({ host: '127.0.0.1', port: 0, workers: [{ config: {
  name, compatibilityDate: '2026-12-14', manifest: { mainModule, modulesRoot: fileURLToPath(root), modules },
}}] });
after(() => mf.dispose());
const call = async (path, init) => (await mf.getWorker(name)).fetch('http://127.0.0.1' + path, init);
const post = (body) => call('/internal/core-v2/request', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
test('workerd: dedicated internal health and no legacy public chat path', async () => {
  const health = await call('/internal/core-v2/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { component: 'trinity-core-v2', inferenceVerified: false, executionAvailable: false });
  assert.equal((await call('/api/chat')).status, 404);
});
test('workerd: planning can return a draft but never executes or creates a receipt', async () => {
  const r = await post({ kind: 'plan-preview', intent: 'hustle-draft', objective: 'Porovnať rozsah.' });
  assert.equal(r.status, 200);
  const x = await r.json();
  assert.equal(x.status, 'draft-plan');
  assert.equal(x.review.executionAllowed, false);
  assert.deepEqual(x.actionReceipts, []);
});
test('workerd: no provider is reported as unavailable; unsupported operations are rejected', async () => {
  const chat = await post({ kind: 'chat', message: 'Ahoj' });
  assert.equal(chat.status, 503);
  assert.deepEqual(await chat.json(), { status: 'chat-unavailable', actionReceipts: [] });
  assert.equal((await post({ kind: 'execute' })).status, 400);
});
test('workerd: body bounds and method checks', async () => {
  assert.equal((await post({ kind: 'chat', message: 'x'.repeat(17000) })).status, 413);
  assert.equal((await call('/internal/core-v2/request')).status, 405);
});