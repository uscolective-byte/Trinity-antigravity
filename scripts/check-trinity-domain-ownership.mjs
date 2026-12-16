import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = file => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
export function assertDomainOwnership(productionRoot, production, staging, auxiliary = []) {
  const owns = (config, hostname) => {
    assert.equal(config.routes?.length, 1, 'Expected exactly one declared route');
    assert.equal(config.routes[0].pattern, hostname);
    assert.equal(config.routes[0].custom_domain, true);
  };
  for (const config of [productionRoot, production, production.env?.production].filter(Boolean)) {
    assert.equal(config.name, 'trinity');
    owns(config, 'auru.space');
  }
  assert.equal(production.main, 'src/main-core-entry.mjs', 'Canonical gateway entry drift');
  assert.equal(productionRoot.main, 'src/index.ts', 'Root gateway entry drift');
  for (const config of [productionRoot, production, productionRoot.env?.production, production.env?.production]) {
    assert.deepEqual(config?.services?.filter(service => service.binding === 'REBUILD_PORTAL_CORE'), [
      { binding: 'REBUILD_PORTAL_CORE', service: 'trinity-rebuild-portal' }
    ], 'Missing, duplicate or wrong production portal binding');
  }
  assert.equal(staging.name, 'trinity-staging');
  owns(staging, 'auru.dev');
  assert.equal(staging.workers_dev, false);
  assert.equal(staging.preview_urls, false);
  assert.equal(staging.keep_vars, true);
  assert.equal(staging.vars.TRINITY_ENV, 'staging');
  assert.deepEqual(staging.services.filter(service => service.binding === 'HUSTLE_OS'), [
    { binding: 'HUSTLE_OS', service: 'trinity-hustle-os-staging' }
  ]);
  for (const config of [production, production.env?.production].filter(Boolean)) {
    assert.deepEqual(config.services.filter(service => service.binding === 'HUSTLE_OS'), [
      { binding: 'HUSTLE_OS', service: 'trinity-hustle-os-production' }
    ]);
    assert.deepEqual(config.services.filter(service => service.binding === 'TRINITY_BRIDGE_SERVICE'), [
      { binding: 'TRINITY_BRIDGE_SERVICE', service: 'trinity-bridge' }
    ]);
  }
  for (const [field, key] of [['d1_databases', 'database_id'], ['kv_namespaces', 'id'], ['r2_buckets', 'bucket_name']]) {
    const dev = staging[field].map(x => x[key]);
    for (const x of production[field]) assert.ok(!dev.includes(x[key]), 'Shared ' + field + ' binding: ' + x.binding);
  }
  for (const config of auxiliary) {
    assert.notEqual(config.name, 'trinity');
    assert.notEqual(config.name, 'trinity-staging');
    assert.equal((config.routes ?? []).length, 0);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assertDomainOwnership(read('wrangler.jsonc'), read('Trinity/wrangler.jsonc'), read('Trinity/wrangler.staging.jsonc'), [
    read('Auru-Dev-Worker/wrangler.jsonc'), read('Trinity/wrangler.integrations.jsonc'), read('Trinity/wrangler.knowledge.jsonc')
  ]);
  console.log('Verified repository configuration: auru.space -> trinity -> protected portal; staging resources isolated.');
}
