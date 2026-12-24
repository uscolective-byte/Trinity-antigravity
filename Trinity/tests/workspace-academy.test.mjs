import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {academyTopics,academyReply,getHandbookContext} from '../../packages/trinity-v2/src/lib/rebuild-knowledge.mjs';
const ctx={access:{aud:'academy-test',getIdentity:async()=>({email:'owner@example.test'})}};
const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'academy-test',AI:{run:()=>assert.fail('academy must not call inference or external hardware')}};
const send=(message,context=ctx)=>serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message})}),env,context,portal);
test('academy returns twelve sourced lessons and independent, honest single-question grading',async()=>{
 const expected={tools:'B',quantum:'B',metaphysics:'C',robotics:'A',logic:'B',psychology:'C',reasoning:'A',evaluation:'C',coding:'A',marketing:'B',finance:'C',biomedicine:'A'};
 assert.deepEqual(academyTopics,Object.keys(expected));
 const root=await (await send('/academy')).json();assert.match(root.text,/Nejde o pretrénovanie váh/);
 for(const id of academyTopics){
  const lesson=await (await send('/academy '+id)).json();
  assert.equal(lesson.status,'handbook-text');assert.match(lesson.text,/Zdroj:/);
  assert.equal(lesson.source.reference,academyReply('/academy '+id).source.reference);
  const quiz=await (await send('/academy quiz '+id)).json();assert.match(quiz.text,/A\)/);assert.equal(quiz.source.correct,undefined);
  for(const a of ['A','B','C']){
   const grade=await (await send('/academy answer '+id+' '+a)).json();
   assert.equal(grade.source.correct,a===expected[id]);assert.deepEqual(grade.actionReceipts,[]);
   assert.match(grade.text,/iba pre túto otázku/);
  }
 }
 assert.equal((await send('/academy',{})).status,403);
 assert.match(getHandbookContext('access-portal'),/Metafyzika a epistemológia/);
});
test('quantum angle is an actual bounded classical probability calculation',async()=>{
 for(const [angle,p0,p1] of [[0,1,0],[90,0.5,0.5],[180,0,1],[360,1,0]]){
  const d=await (await send('/quantum-angle '+angle)).json();assert.equal(d.source.kind,'classical-analytic-calculation');
  assert.ok(Math.abs(d.source.p0-p0)<1e-12);assert.ok(Math.abs(d.source.p1-p1)<1e-12);
  assert.ok(Math.abs(d.source.p0+d.source.p1-1)<1e-12);assert.match(d.text,/nie meranie kvantového hardvéru/);
 }
 for(const x of ['NaN','Infinity','-1','361','90; fetch("secret")','1e2','90/2']){
  const d=await (await send('/quantum-angle '+x)).json();assert.equal(d.source.kind,'academy-input-validation');
 }
 assert.equal(academyReply('Please do something'),null);
});

test('academy assigns all 48 advisory roles exactly once across eight blocks',async()=>{
 const {AGENTS}=await import('../src/registry.js');
 const {readFileSync}=await import('node:fs');
 const rows=readFileSync(new URL('../../docs/antigravity/academy-48.md',import.meta.url),'utf8')
   .split('\n').filter(line=>/^\| [1-8] \|/.test(line)).map(line=>line.split('|')[3].trim().split(', '));
 assert.equal(rows.length,8);
 assert.ok(rows.every(row=>row.length===6));
 assert.deepEqual(rows.flat().sort(),[...AGENTS.map(a=>a.id),'neo','anderson'].sort());
});

test('advanced labs grade only the chosen option behind Access',async()=>{
 const expected={logic:'B',metaphysics:'A',quantum:'C',nuclear:'B',psychology:'C',consciousness:'A',dialogue:'B',symbolism:'C',control:'A',biomedicine:'B',bioorganic:'C',innovation:'A'};
 assert.equal((await send('/academy lab',{})).status,403);
 const menu=await (await send('/academy lab')).json();
 for(const [id,key] of Object.entries(expected)){
   const cmd='/academy lab '+id;
   assert.ok(menu.text.includes(cmd+' — '));
   const task=await (await send(cmd)).json();
   assert.equal(task.source.correct,undefined);
   for(const option of ['A','B','C']){
     const result=await (await send(cmd+' '+option)).json();
     assert.equal(result.source.correct,option===key,id);
     assert.match(result.source.reference,/^https:/);
     assert.deepEqual(result.actionReceipts,[]);
   }
 }
 for(const bad of ['constructor','logic x','logic b c'])assert.equal(academyReply('/academy lab '+bad).source.kind,'academy-input-validation');
});
