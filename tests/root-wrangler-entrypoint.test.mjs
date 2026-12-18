import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {assertDomainOwnership} from '../scripts/check-trinity-domain-ownership.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const load = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const canonical = load('Trinity/wrangler.jsonc');
const mirror = load('wrangler.jsonc');

test('root deployment retains canonical bindings, lifecycle, auth metadata and environments', () => {
  for (const name of ['name', 'account_id', 'routes', 'exports', 'durable_objects', 'services', 'workflows',
    'kv_namespaces', 'r2_buckets', 'vectorize', 'secrets_store_secrets', 'vars', 'version_metadata'])
    assert.deepEqual(mirror[name], canonical[name], name);
  assert.equal(mirror.main, 'src/index.ts');
  assert.equal(Object.hasOwn(mirror, 'migrations'), false);
  assert.deepEqual(Object.keys(mirror.exports).sort(), ['ChatAgent', 'GuardianAgent', 'TrinityAgent']);
  for (const environment of Object.keys(canonical.env)) {
    for (const name of ['name', 'routes', 'vars', 'durable_objects', 'services', 'secrets_store_secrets'])
      assert.deepEqual(mirror.env[environment][name], canonical.env[environment][name], environment + '.' + name);
  }
});

test('root and canonical builds share the gateway without losing legacy exports', () => {
  const entry = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  const gateway = readFileSync(new URL('../Trinity/src/main-core-entry.mjs', import.meta.url), 'utf8');
  assert.match(entry, /export \* from ['"]\.\.\/Trinity\/src\/main-core-entry\.mjs['"]/);
  assert.match(entry, /export \{\s*default\s*\} from ['"]\.\.\/Trinity\/src\/main-core-entry\.mjs['"]/);
  assert.match(gateway, /export \* from ['"]\.\/index\.js['"]/);
  assert.doesNotMatch(entry, /class\s+TrinityAgent|new Hono|status\s*:\s*['"]alive['"]/);
});

test('release preflight rejects a dropped or rerouted portal binding', () => {
  const staging = load('Trinity/wrangler.staging.jsonc');
  assert.doesNotThrow(() => assertDomainOwnership(mirror, canonical, staging));
  for (const mode of ['missing', 'wrong', 'duplicate']) {
    const config = structuredClone(canonical);
    const services = config.env.production.services;
    const index = services.findIndex(x => x.binding === 'REBUILD_PORTAL_CORE');
    assert.notEqual(index, -1);
    if (mode === 'missing') services.splice(index, 1);
    if (mode === 'wrong') services[index].service = 'trinity-rebuild-training';
    if (mode === 'duplicate') services.push(services[index]);
    assert.throws(() => assertDomainOwnership(mirror, config, staging), /production portal binding/);
  }
});

test('D1 migration paths remain valid from the root working directory', () => {
  for (const group of [mirror, ...Object.values(mirror.env)]) for (const database of group.d1_databases || [])
    if (database.migrations_dir) {
      const expected = database.binding === 'OPS_TICKETS' ? 'Trinity/migrations-rebuild-ops' : 'Trinity/migrations';
      assert.equal(database.migrations_dir, expected);
      assert.ok(existsSync(new URL('../' + expected, import.meta.url)));
    }
});

test('root configuration generator reports an up-to-date compatibility configuration', () => {
  const result = spawnSync(process.execPath, ['scripts/sync-root-wrangler.mjs', '--check'], {cwd: root, encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr);
});

test('unified workspace points to the same three resources as the compatibility portal', () => {
  const portal = load('Trinity/wrangler.rebuild-portal.jsonc');
  for (const config of [canonical,canonical.env.production,mirror,mirror.env.production]) {
    for (const field of ['services','r2_buckets','d1_databases']) {
      const [binding] = portal[field];
      const matches = config[field].filter(x => x.binding === binding.binding);
      assert.equal(matches.length,1,field);
      const {migrations_dir:_a,...actual} = matches[0];
      const {migrations_dir:_b,...expected} = binding;
      assert.deepEqual(actual,expected,field);
    }
  }
});
