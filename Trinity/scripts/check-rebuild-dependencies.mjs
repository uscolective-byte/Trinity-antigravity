import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = new URL('../../', import.meta.url);
const read = (file) => readFile(new URL(file, root), 'utf8');
const readJson = async (file) => JSON.parse(await read(file));

export function deploymentOrder(components) {
  const started = new Set(), done = new Set(), order = [];
  function visit(name) {
    if (started.has(name)) throw new Error('Service dependency cycle: ' + [...started, name].join(' -> '));
    if (done.has(name)) return;
    if (!Object.hasOwn(components, name)) throw new Error('Unlisted Worker dependency: ' + name);
    started.add(name);
    const seen = new Set();
    for (const spec of components[name].services) {
      if (seen.has(spec.binding)) throw new Error('Duplicate service binding: ' + name + '/' + spec.binding);
      seen.add(spec.binding);
      visit(spec.service);
    }
    started.delete(name);
    done.add(name);
    order.push(name);
  }
  for (const name of Object.keys(components)) visit(name);
  return order;
}

export function assertWorkerBindings(name, expected, actual) {
  const byName = (list) => new Map(list.map((item) => [item.binding, item]));
  const wanted = byName(expected), found = byName(actual);
  if (actual.length !== found.size || found.size !== wanted.size) {
    throw new Error('Unexpected or duplicate Worker bindings: ' + name);
  }
  for (const [binding, spec] of wanted) {
    const next = found.get(binding);
    if (!next || next.service !== spec.service || next.entrypoint !== spec.entrypoint ||
        Object.keys(next).some((key) => !['binding', 'service', 'entrypoint'].includes(key))) {
      throw new Error('Worker target or entrypoint drift: ' + name + '/' + binding);
    }
  }
}

export function assertReviewedKnowledgeBinding(name, declared, bindings) {
  const wants = name === 'trinity-rebuild-portal';
  if (!wants) {
    if (declared !== undefined || bindings !== undefined) throw new Error('R2 is not allowed for ' + name);
    return;
  }
  if (!declared || declared.binding !== 'REVIEWED_KNOWLEDGE' ||
      declared.bucket !== 'trinity-reviewed-knowledge' || Object.keys(declared).length !== 2 ||
      !Array.isArray(bindings) || bindings.length !== 1 ||
      bindings[0]?.binding !== declared.binding || bindings[0]?.bucket_name !== declared.bucket ||
      Object.keys(bindings[0] ?? {}).length !== 2) throw new Error('Reviewed R2 target drift: ' + name);
}

// Only the explicitly approved development-artifact reader binding is allowed on
// the training worker; reviewed knowledge and other R2 resources stay separate.
export function assertRebuildR2Bindings(name, component, bindings) {
  if (name !== 'trinity-rebuild-training') {
    if (component.previewArtifacts !== undefined) throw new Error('Preview R2 is not allowed for ' + name);
    return assertReviewedKnowledgeBinding(name, component.reviewedKnowledge, bindings);
  }
  const declared = component.previewArtifacts;
  if (component.reviewedKnowledge !== undefined || !declared ||
      declared.binding !== 'DEV_SITE_PREVIEWS' || declared.bucket !== 'trinity-development-artifacts' ||
      Object.keys(declared).length !== 2 || !Array.isArray(bindings) || bindings.length !== 1 ||
      bindings[0]?.binding !== declared.binding || bindings[0]?.bucket_name !== declared.bucket ||
      Object.keys(bindings[0] ?? {}).length !== 2) throw new Error('Preview R2 target drift: ' + name);
}

export async function inspectRebuildDependencies() {
  const { schemaVersion, components } = await readJson('Trinity/rebuild-dependencies.json');
  if (schemaVersion !== 1) throw new Error('Unsupported Trinity dependency manifest');
  const order = deploymentOrder(components);
  const ids = order.map(name => components[name].opsDatabase?.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) throw new Error('D1 reused across environments');
  for (const name of order) {
    const component = components[name];
    if (component.config.endsWith('.toml')) {
      // The heartbeat manifest is deliberately a leaf. Full TOML syntax and storage
      // migrations are validated separately by Wrangler, not parsed here.
      const source = await read(component.config);
      if (name !== 'trinity-rebuild-pc-heartbeat' || component.services.length !== 0 ||
          !/^name\s*=\s*"trinity-rebuild-pc-heartbeat"\s*$/m.test(source) ||
          /^\s*\[\s*\[?\s*(?:[^\]]*\.)?services\b/m.test(source) ||
          /^\s*services\s*=/m.test(source) ||
          !/^workers_dev\s*=\s*false\s*$/m.test(source) ||
          !/^preview_urls\s*=\s*false\s*$/m.test(source)) throw new Error('Heartbeat leaf contract changed');
      continue;
    }
    const config = await readJson(component.config);
    if (config.name !== name || config.workers_dev !== false || config.preview_urls !== false ||
        Object.hasOwn(config, 'env')) throw new Error('Unexpected Worker target or exposure: ' + name);
    assertWorkerBindings(name, component.services, config.services ?? []);
    const forbidden = ['routes', 'route', 'kv_namespaces',
      'triggers', 'queues', 'workflows', 'durable_objects'];
    if (forbidden.some((key) => Object.hasOwn(config, key))) {
      throw new Error('Unexpected state, public route or side-effect binding: ' + name);
    }
    assertRebuildR2Bindings(name, component, config.r2_buckets);
    const databases = config.d1_databases ?? [];
    const expectedDb = component.opsDatabase;
    if (databases.length !== (expectedDb ? 1 : 0) || (expectedDb && (
        databases[0].binding !== 'OPS_TICKETS' || databases[0].database_name !== expectedDb.name ||
        databases[0].database_id !== expectedDb.id ||
        databases[0].migrations_dir !== 'migrations-rebuild-ops'))) throw new Error('D1 target drift: ' + name);
    if (config.ai?.binding !== (component.platform.includes('AI') ? 'AI' : undefined)) {
      throw new Error('Workers AI binding drift: ' + name);
    }
  }
  return order;
}

export async function inspectLiveSnapshot(snapshot) {
  const { components } = await readJson('Trinity/rebuild-dependencies.json');
  const order = deploymentOrder(components);
  for (const name of order) {
    const live = snapshot?.[name];
    if (!live?.version || live.workersDev !== false || live.previews !== false ||
        !Array.isArray(live.bindings)) throw new Error('Unverified or exposed Worker: ' + name);
    const dependencies = live.bindings.filter((item) => item.type === 'service').map(
      ({ name: binding, service, entrypoint }) => ({ binding, service, entrypoint }),
    );
    assertWorkerBindings(name, components[name].services, dependencies);
    const liveR2 = live.bindings.filter(item => item.type === 'r2_bucket').map(item =>
      ({binding:item.name,bucket_name:item.bucket_name}));
    assertRebuildR2Bindings(name, components[name], liveR2.length ? liveR2 : undefined);
    if (new Set(live.bindings.map((item) => item.name)).size !== live.bindings.length ||
        components[name].platform.some((binding) => !live.bindings.some((item) => item.name === binding)) ||
        live.bindings.some((item) => !['plain_text', 'ai', 'service', 'r2_bucket'].includes(item.type) &&
          !(name === 'trinity-rebuild-pc-heartbeat' && item.name === 'BRIDGE_STATE' &&
            item.type === 'durable_object_namespace') &&
          !(components[name].opsDatabase && item.name === 'OPS_TICKETS' && item.type === 'd1' &&
            (item.id ?? item.database_id) === components[name].opsDatabase.id))) throw new Error('Live resource drift: ' + name);
  }
  return order;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: {
    json: { type: 'boolean' }, 'live-snapshot': { type: 'string' },
  } });
  const order = await inspectRebuildDependencies();
  if (values['live-snapshot']) {
    await inspectLiveSnapshot(JSON.parse(await readFile(values['live-snapshot'], 'utf8')));
  }
  console.log(values.json ? JSON.stringify(order) :
    (values['live-snapshot'] ? 'Repository and supplied live snapshot verified.' :
      'Local configuration verified.') + ' Deploy dependencies first: ' + order.join(' → '));
}
