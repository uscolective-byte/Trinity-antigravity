import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';

const root = new URL('../../../', import.meta.url);
const mainModule = 'Trinity/src/index.rebuild.js';
const paths = [mainModule, 'Trinity/src/rebuild-access.js', 'Trinity/src/rebuild-bridge-status.js', 'Trinity/src/rebuild-hustle-brief.mjs', ...[
  'src/workers/core-v2-candidate.mjs',
  'src/workers/truth-verifier.mjs',
  'src/chat-inference.mjs',
  'src/lib/trinity-core-v2.mjs',
  'src/lib/foundation.mjs',
  'src/lib/rebuild-knowledge.mjs',
  'src/lib/advisory-planner.mjs',
  'src/lib/tool-catalog.mjs',
  'src/lib/worker-runtime.mjs',
  'src/lib/service-client.mjs',
].map((path) => 'packages/trinity-v2/' + path)];
const modules = Object.fromEntries(await Promise.all(paths.map(async (path) =>
  [path, { type: 'esm', contents: await readFile(new URL(path, root), 'utf8') }],
)));
const name = 'trinity-rebuild-training-runtime';
const config = JSON.parse(await readFile(new URL('Trinity/wrangler.rebuild.jsonc', root), 'utf8'));
const runtime = new Miniflare({ host: '127.0.0.1', port: 0, workers: [{ config: {
  name, compatibilityDate: config.compatibility_date, manifest: { mainModule, modulesRoot: fileURLToPath(root), modules },
  env: { REBUILD_MODE: { type: 'text', value: 'local-training' } },
} }] });
after(() => runtime.dispose());

test('workerd: independent home, learning, catalog and unavailable inference', async () => {
  const worker = await runtime.getWorker(name);
  const local = 'http://127.0.0.1';
  const page = await worker.fetch(local + '/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Trinity · nový začiatok/);
  const lesson = await worker.fetch(local + '/learn/truth');
  assert.match(await lesson.text(), /Bez overeného dokladu nepotvrdzujem/);
  const catalog = await worker.fetch(local + '/api/capabilities');
  assert.ok((await catalog.json()).profile.catalog.length > 10);
  const chat = await worker.fetch(local + '/api/chat', {
    method: 'POST', headers: { origin: local, 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Ahoj' }),
  });
  assert.equal(chat.status, 503);
  assert.deepEqual(await chat.json(), { status: 'chat-unavailable', actionReceipts: [] });
  assert.equal((await worker.fetch('https://auru.space/')).status, 404);
});
