import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import gateway from '../src/workspace-gateway.mjs';

const root = new URL('../', import.meta.url);
const topology = JSON.parse(await readFile(new URL('architecture/local-workers.json', root), 'utf8'));
const sources = [...new Set(topology.map(({ file }) => file)
  .concat(['src/gateway.mjs', 'src/chat-inference.mjs', 'src/lib/chat-bounds.mjs', 'src/lib/foundation.mjs', 'src/lib/expertise.mjs', 'src/lib/rebuild-knowledge.mjs', 'src/lib/tool-catalog.mjs', 'src/workers/truth-verifier.mjs', 'src/lib/worker-runtime.mjs', 'src/lib/service-client.mjs']))];
const modules = Object.fromEntries(await Promise.all(sources.map(async (file) =>
  [file, { type: 'esm', contents: await readFile(new URL(file, root), 'utf8') }],
)));
const workers = topology.map(({ name, file, serviceBindings }) => ({
  config: {
    name,
    compatibilityDate: '2026-12-14',
    manifest: { mainModule: file, modulesRoot: fileURLToPath(root), modules },
    env: Object.fromEntries(Object.entries(serviceBindings || {}).map(([binding, worker]) =>
      [binding, { type: 'worker', worker }],
    )),
  },
}));
const mf = new Miniflare({ host: '127.0.0.1', port: 0, workers });
const dispatch = async (...args) => (await mf.getWorker('trinity-rebuild-gateway')).fetch(...args);
after(() => mf.dispose());

test('workerd: health and both chat names resolve through internal service bindings', async () => {
  const response = await dispatch('http://127.0.0.1/ready/worker-bindings');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    scope: 'worker-connectivity',
    dependencies: { health: 'reachable', chat: 'reachable', legacyChat: 'reachable' },
    inferenceVerified: false,
  });
  assert.equal((await dispatch('http://127.0.0.1/health')).status, 200);
});

test('workerd: gateway exposes no chat or execution route', async () => {
  for (const path of ['/internal/chat', '/internal/health', '/execute', '/bridge/execute']) {
    assert.equal((await dispatch('http://127.0.0.1' + path)).status, 404);
  }
  assert.equal((await dispatch('http://127.0.0.1/ready/worker-bindings', { method: 'POST' })).status, 405);
});

test('workerd: chat worker does not claim inference when AI is unbound', async () => {
  const worker = await mf.getWorker('trinity-rebuild-chat');
  const response = await worker.fetch('http://127.0.0.1/internal/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Ahoj' }),
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'inference-unavailable' });
});

test('missing binding prevents readiness', async () => {
  const response = await gateway.fetch(new Request('https://test.invalid/ready/worker-bindings'), {});
  assert.equal(response.status, 503);
  assert.deepEqual((await response.json()).dependencies, {
    health: 'not-configured', chat: 'not-configured', legacyChat: 'not-configured',
  });
});
