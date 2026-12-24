import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertReviewedKnowledgeBinding, assertRebuildR2Bindings, inspectRebuildDependencies } from '../scripts/check-rebuild-dependencies.mjs';
const read = async s=>JSON.parse(await readFile(new URL('../wrangler.rebuild'+s+'.jsonc',import.meta.url),'utf8'));

test('local training, cloud training and public-domain portal are distinct deployment targets',async()=>{
 const [local,stage,portal,draft]=await Promise.all(['','-stage','-portal','-hustle-draft'].map(read));
 assert.equal(new Set([local.name,stage.name,portal.name,draft.name]).size,4);
 assert.equal(local.name,'trinity-rebuild-local');
 assert.equal(local.dev.ip,'127.0.0.1');
 assert.equal(local.vars.REBUILD_MODE,'local-training');
 assert.equal(stage.vars.REBUILD_MODE,'access-training');
 assert.equal(portal.vars.REBUILD_MODE,'access-portal');
 assert.deepEqual(stage.services.map(s=>s.binding),['HUSTLE_TRAINING_DRAFT','PC_BRIDGE_V3_SUMMARY']);
 assert.deepEqual(stage.services[1],{binding:'PC_BRIDGE_V3_SUMMARY',service:'trinity-rebuild-pc-heartbeat',entrypoint:'BridgeSummary'});
 for(const config of [local,stage,portal,draft]){
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  for(const k of ['routes','route','kv_namespaces','triggers']) assert.equal(Object.hasOwn(config,k),false);
 }
 assert.equal(local.services,undefined);
 assert.equal(local.d1_databases,undefined);
 assert.equal(draft.d1_databases,undefined);
 assert.equal(stage.d1_databases.length,1);
 assert.equal(portal.d1_databases.length,1);
 assert.equal(stage.d1_databases[0].binding,'OPS_TICKETS');
 assert.equal(portal.d1_databases[0].binding,'OPS_TICKETS');
 assert.notEqual(stage.d1_databases[0].database_id,portal.d1_databases[0].database_id);
 assert.deepEqual(portal.services,[stage.services[1]]);
 assert.equal(portal.vars.PC_BRIDGE_SIGNAL_PROFILE,'signed-dell-minute');
});

test('rebuild graph validates local config and orders dependencies before callers', async()=>{
 const { inspectRebuildDependencies } = await import('../scripts/check-rebuild-dependencies.mjs');
 const order = await inspectRebuildDependencies();
 assert.ok(order.indexOf('trinity-rebuild-pc-heartbeat') < order.indexOf('trinity-rebuild-portal'));
 assert.ok(order.indexOf('trinity-rebuild-hustle-draft') < order.indexOf('trinity-rebuild-training'));
});

test('release dependency validation blocks cycles, missing Workers and default RPC drift', async()=>{
 const { deploymentOrder, assertWorkerBindings } = await import('../scripts/check-rebuild-dependencies.mjs');
 const node=(...services)=>({services});
 const call=(service,entrypoint)=>({binding:'STATUS',service,entrypoint});
 assert.throws(()=>deploymentOrder({a:node(call('b')),b:node(call('a'))}),/cycle: a -> b -> a/);
 assert.throws(()=>deploymentOrder({a:node(call('b'))}),/Unlisted Worker dependency: b/);
 assert.throws(()=>deploymentOrder({a:node(call('b'),call('b')),b:node()}),/Duplicate service binding/);
 assert.throws(()=>assertWorkerBindings('a',[call('b','BridgeSummary')],[call('b')]),/entrypoint drift/);
 assert.throws(()=>assertWorkerBindings('a',[call('b','BridgeSummary')],[call('legacy','BridgeSummary')]),/entrypoint drift/);
 assert.throws(()=>assertWorkerBindings('a',[call('b','BridgeSummary')],[{...call('b','BridgeSummary'), environment:'legacy'}]),/entrypoint drift/);
});


test('Only the documented reviewed R2 bucket is accepted, and only on the portal',async()=>{
 const declared={binding:'REVIEWED_KNOWLEDGE',bucket:'trinity-reviewed-knowledge'};
 const expected=[{binding:'REVIEWED_KNOWLEDGE',bucket_name:'trinity-reviewed-knowledge'}];
 const portal=await read('-portal');
 assert.deepEqual(portal.r2_buckets,expected);
 for(const suffix of ['', '-hustle-draft']) assert.equal(Object.hasOwn(await read(suffix),'r2_buckets'),false);
 assert.doesNotThrow(()=>assertReviewedKnowledgeBinding('trinity-rebuild-portal',declared,expected));
 assert.throws(()=>assertReviewedKnowledgeBinding('trinity-rebuild-training',undefined,expected),/not allowed/);
 assert.throws(()=>assertReviewedKnowledgeBinding('trinity-rebuild-portal',declared,[{...expected[0],bucket_name:'trinity'}]),/target drift/);
 assert.throws(()=>assertReviewedKnowledgeBinding('trinity-rebuild-portal',declared,[...expected,...expected]),/target drift/);
 assert.throws(()=>assertReviewedKnowledgeBinding('trinity-rebuild-portal',declared),/target drift/);
 await inspectRebuildDependencies();
});

test('only the exact approved private preview artifact bucket is allowed on training',async()=>{
 const name='trinity-rebuild-training';
 const decl={previewArtifacts:{binding:'DEV_SITE_PREVIEWS',bucket:'trinity-development-artifacts'}};
 const allowed=[{binding:'DEV_SITE_PREVIEWS',bucket_name:'trinity-development-artifacts'}];
 assert.deepEqual((await read('-stage')).r2_buckets,allowed);
 assert.doesNotThrow(()=>assertRebuildR2Bindings(name,decl,allowed));
 assert.throws(()=>assertRebuildR2Bindings(name,decl,[...allowed,...allowed]),/target drift/);
 assert.throws(()=>assertRebuildR2Bindings(name,decl,[{...allowed[0],bucket_name:'trinity'}]),/target drift/);
 assert.throws(()=>assertRebuildR2Bindings(name,decl,undefined),/target drift/);
 assert.throws(()=>assertRebuildR2Bindings('trinity-rebuild-portal',decl,allowed),/not allowed/);
});
