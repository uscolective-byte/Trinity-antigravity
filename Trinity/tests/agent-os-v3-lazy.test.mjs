import test from 'node:test';
import assert from 'node:assert/strict';
import {workerProfiles,antAddress,agentRequest} from '../src/agent-os.js';
const env=Object.fromEntries(['ANALYZER','ARCHITECT','PLANNER','CODEGEN','TESTER','MEMORY','OPTIMIZER','SENTINEL'].map(name=>['AURA_'+name,{fetch:()=>assert.fail('planning must not dispatch')}]));
const request=(version='')=>new Request('https://auru.space/api/agent-os'+version);
test('default v2 response remains compatible',async()=>{
 const x=await (await agentRequest(request(),env,{role:'owner'},[])).json();
 assert.equal(x.version,2);assert.equal(x.plannedSlots,100000);assert.equal(x.slotsPerColony,1250);
 assert.equal(x.boundSlots,100000);assert.equal(x.dispatchEnabled,false);
});
test('opt-in v3 allocates a billion logical positions without materializing slots',async()=>{
 const x=await (await agentRequest(request('?version=3'),env,{role:'owner'},[])).json();
 assert.equal(x.version,3);assert.equal(x.plannedSlots,1000000000);assert.equal(x.plannedColonies,80);assert.equal(x.slotsPerColony,12500000);
 assert.equal(x.boundSlots,1000000000);assert.equal(x.boundColonies,80);assert.equal(x.dispatchEnabled,false);
 assert.equal(x.workers.filter(w=>w.allocation).flatMap(w=>w.allocation.colonies).length,80);
 assert.ok(JSON.stringify(x).length<50000);
});
test('all original 100,000 addresses unchanged, boundaries and missing bindings rejected',()=>{
 const old=workerProfiles(env), next=workerProfiles(env,3);
 for(let i=1;i<=100000;i++)assert.deepEqual(antAddress(old,i),antAddress(next,i,3));
 assert.equal(antAddress(next,1000000000,3).position,12500000);
 assert.equal(antAddress(next,1000000000,3).colony,80);
 for(const n of [0,-1,1.1,1000000001,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(antAddress(next,n,3),null);
 assert.equal(antAddress(workerProfiles({},3),1,3),null);
});
test('non-owner cannot read expanded plan',async()=>{
 await assert.rejects(()=>agentRequest(request('?version=3'),env,{role:'user'},[]),e=>e.status===403);
});
