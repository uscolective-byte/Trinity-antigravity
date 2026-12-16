import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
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
  for(const k of ['routes','route','d1_databases','kv_namespaces','triggers','r2_buckets']) assert.equal(Object.hasOwn(config,k),false);
 }
 assert.equal(local.services,undefined);
 assert.deepEqual(portal.services,[stage.services[1]]);
 assert.equal(portal.vars.PC_BRIDGE_SIGNAL_PROFILE,'signed-dell-minute');
});
