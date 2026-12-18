import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename, extname } from 'node:path';
import { loadTrinityWorkerModules } from './helpers/worker-dist.mjs';

const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const entry = basename(config.main, extname(config.main)) + '.js';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'trinity-worker-dist-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('canonical production entry is first and binary and text assets use their correct module type', t => {
  const dir = fixture(t);
  writeFileSync(join(dir, entry), 'export default { fetch() { return new Response("fixture"); } };');
  if (entry !== 'index.js') writeFileSync(join(dir, 'index.js'), 'stale legacy fixture');
  writeFileSync(join(dir, 'fixture.webp'), Buffer.from([1, 2, 3]));
  writeFileSync(join(dir, 'fixture.png'), Buffer.from([4, 5, 6]));
  writeFileSync(join(dir, 'fixture.html'), '<p>fixture</p>');
  writeFileSync(join(dir, entry + '.map'), '{}');
  writeFileSync(join(dir, 'README.md'), 'fixture');
  const modules = loadTrinityWorkerModules(dir);
  assert.deepEqual(modules[0], { type: 'ESModule', path: join(dir, entry) });
  assert.deepEqual(Object.fromEntries(modules.slice(1).map(m => [basename(m.path), m.type])),
    { 'fixture.html': 'Text', 'fixture.png': 'Data', 'fixture.webp': 'Data' });
  assert.equal(modules.filter(m => m.type === 'ESModule').length, 1);
});

test('missing canonical bundle cannot silently fall back to a stale legacy entry', t => {
  const dir = fixture(t);
  if (entry !== 'index.js') writeFileSync(join(dir, 'index.js'), 'stale legacy fixture');
  assert.throws(() => loadTrinityWorkerModules(dir), /Missing canonical Worker bundle/);
});

test('empty canonical bundle is rejected before Miniflare starts', t => {
  const dir = fixture(t);
  writeFileSync(join(dir, entry), '');
  assert.throws(() => loadTrinityWorkerModules(dir), /Missing canonical Worker bundle/);
});
