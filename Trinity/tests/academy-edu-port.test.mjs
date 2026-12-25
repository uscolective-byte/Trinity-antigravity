import test from 'node:test';
import assert from 'node:assert/strict';
import {rebuildAcademyCatalog,eduReply} from '../src/rebuild-academy-catalog.mjs';
import {renderSchoolPage} from '../src/rebuild-school-ui.mjs';
import portal from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
test('exact four tracks selectable, all 48 planned only and no completion claims',()=>{
 const c=rebuildAcademyCatalog();
 assert.equal(c.planned_count,48);assert.equal(c.planned_minutes,480);
 assert.equal(new Set(c.lessons.map(l=>l.id)).size,48);
 assert.equal(new Set(c.lessons.map(l=>l.track)).size,4);
 assert.equal(c.completed_count,0);
 for(const l of c.lessons){
  const r=eduReply('/academy edu '+l.id);
  assert.deepEqual(r.source.lesson,l);assert.deepEqual(r.actionReceipts,[]);
  assert.equal(l.execution_available,false);assert.equal(l.state,'not_started');
  assert.match(renderSchoolPage(),new RegExp('/academy edu '+l.id));
 }
 assert.equal(eduReply('/academy edu invalid').source.lesson,undefined);
 assert.equal(eduReply('/academy omega'),null);
});
test('canonical chat accesses EDU only with owner session, no inference',async()=>{
 const context={access:{aud:'academy-test',getIdentity:async()=>({email:'owner@example.test'})}};
 const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'academy-test',AI:{run:()=>assert.fail('no inference')}};
 const send=c=>serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message:'/academy edu R01'})}),env,c,portal);
 const r=await send(context);assert.equal(r.status,200);assert.equal((await r.json()).source.lesson.id,'R01');
 assert.equal((await send({})).status,403);
});
