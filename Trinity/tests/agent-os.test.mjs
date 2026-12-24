import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {agentRequest,agentOSFor,thinkAgent,workerProfiles,antAddress} from '../src/agent-os.js';
import {AGENTS} from '../src/registry.js';
import {services} from '../src/agent-services.js';
const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url)));
const env=Object.fromEntries(config.services.map(({binding})=>[binding,{fetch:()=>assert.fail('dispatch')}]));
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../migrations/0057_audit_logs_ledger.sql',import.meta.url),'utf8'));
env.DB={prepare:sql=>({bind:(...args)=>({run:()=>({meta:db.prepare(sql).run(...args)})})})};
const origin='https://owner.test';
function call(data,role='owner',bindings=env){
 return agentRequest(new Request(origin+'/api/agent-os'+(data?'/think':''),data?{method:'POST',
   headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)}:{}),bindings,{role},AGENTS);
}
test('manifest follows config and aliases do not multiply capacity',async()=>{
 assert.deepEqual(services,Object.fromEntries(config.services.map(x=>[x.binding,x.service])));
 const x=await (await call()).json();
 assert.equal(x.workers.length,new Set(Object.values(services)).size);
 assert.equal(x.registryCount,AGENTS.length);
 assert.equal(x.agents.filter(a=>a.id==='neo').length,1);
 assert.equal(x.version,2);
 assert.equal(x.plannedSlots,100000);
 assert.equal(x.plannedColonies,80);
 assert.equal(x.boundColonies,80);
 assert.equal(x.slotsPerColony,1250);
 assert.equal(x.boundSlots,100000);assert.equal(x.dispatchEnabled,false);
 const targets=new Map(), seats=new Set();
 const colonies=x.workers.flatMap(w=>w.allocation?.colonies??[]);
 assert.equal(new Set(colonies.map(c=>c.id)).size,80);
 const names=['analyzer','architect','planner','codegen','tester','memory','optimizer','sentinel'];
 for(let i=1;i<=100000;i++){
   const a=antAddress(x.workers,i);
   assert.equal(a.number,i);
   if(i<=1000)assert.equal(a.target,'aura_'+names[Math.floor((i-1)/125)]);
   assert.ok(a.colony>=1&&a.colony<=80&&a.position>=1&&a.position<=1250);
   seats.add(a.colony+':'+a.position);
   assert.ok(AGENTS.some(agent=>agent.id===a.role));
   targets.set(a.target,1+(targets.get(a.target)||0));
 }
 assert.equal(targets.size,8);
 assert.equal(seats.size,100000);
 for(const worker of x.workers.filter(w=>w.allocation)){
   assert.equal(worker.allocation.colonies.length,10);
   for(const c of worker.allocation.colonies){
     for(let round=0;round<c.rounds;round++){
       const last=c.first+c.stride*round+c.blockSize-1;
       assert.equal(antAddress(x.workers,last).target,worker.target);
       assert.equal(antAddress(x.workers,last).colony,c.id);
     }
   }
 }
 for(const count of targets.values())assert.equal(count,12500);
 for(const n of [0,100001,1.1,'1'])assert.equal(antAddress(x.workers,n),null);
 assert.equal(antAddress(workerProfiles({...env,AURA_ANALYZER:null}),1),null);
});
test('subroles cannot grant themselves external capabilities',()=>{
 for(const a of agentOSFor({...AGENTS[0],permissions:{approve:true,pay:true}}).agents){
   for(const k of ['approve','pay','deploy','send_external','execute'])assert.equal(a.permissions[k],false);
 }
});
test('owner only, strict input, deny unknown agents and mismatched assignments',async()=>{
 for(const role of ['admin','guest','user'])await assert.rejects(call(null,role),{status:403});
 const task={text:'test'};
 assert.equal((await call({agent:'unknown',task})).status,404);
 await assert.rejects(call({agent:'neo',task,approve:true}),{status:400});
 await assert.rejects(call({agent:'neo',task,ant:1}),{status:409});
 await assert.rejects(call({agent:'neo',task},'owner',{}),{status:503});
});
test('decision priority, durable sanitized audit, no dispatch',async()=>{
 const text='private fixture';
 for(const [task,decision] of [[{text},'draft'],[{text,urgent:true},'escalate_main'],[{text,urgent:true,externalEffect:true},'ask_basterix'],[{text:'real woman',externalEffect:true},'refuse']]){
   const x=await (await call({agent:'requirements',task,ant:1})).json();
   assert.equal(x.decision,decision);assert.equal(x.externalActionPerformed,false);
   const audit=db.prepare('SELECT payload FROM audit_logs WHERE id=?').get(x.auditId);
   assert.equal(JSON.parse(audit.payload).decision,decision);
   assert.ok(!audit.payload.includes(text));
 }
 assert.equal(thinkAgent(null,{}).ok,false);
});
test('losing a single service disables exactly its 12500 addresses, never remapping another group',()=>{
 const full=workerProfiles(env);
 for(const {binding,allocation} of full.filter(p=>p.allocation)){
   const remaining=workerProfiles({...env,[binding]:undefined});
   let missing=0;
   for(let id=1;id<=100000;id++){
     const result=antAddress(remaining,id);
     if(allocation.colonies.some(c=>c.id===antAddress(full,id).colony)){assert.equal(result,null);missing++}
     else assert.deepEqual(result,antAddress(full,id));
   }
   assert.equal(missing,12500);
 }
});

test('last colony routes to security, and missing service removes only its ten colonies',async()=>{
 const payload={agent:'security',ant:100000,task:{text:'scope'}};
 const result=await (await call(payload)).json();
 assert.equal(result.assignment.colony,80);
 assert.equal(result.assignment.position,1250);
 const partial={...env,AURA_SENTINEL:undefined};
 const status=await (await call(null,'owner',partial)).json();
 assert.equal(status.boundColonies,70);
 assert.equal(status.boundSlots,87500);
 await assert.rejects(call(payload,'owner',partial),{status:409});
});
