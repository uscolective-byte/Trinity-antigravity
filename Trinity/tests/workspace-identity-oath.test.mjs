import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import portal from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {canonicalOath,getHandbookContext} from '../../packages/trinity-v2/src/lib/rebuild-knowledge.mjs';
const main={access:{aud:'identity-test',getIdentity:async()=>({email:'owner@example.test'})}};
const other={access:{aud:'identity-test',getIdentity:async()=>({email:'other@example.test'})}};
const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_ADDITIONAL_OWNERS:'other@example.test',ACCESS_AUDIENCE:'identity-test',CHAT_MODEL:'@cf/test/model',AI:{run:()=>assert.fail('explicit identity questions must not invoke inference')}};
const send=(message,context=main,overrides={},body={})=>serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message,...body})}),{...env,...overrides},context,portal);
test('oath exactly matches original canonical source, not a model story',async()=>{
 const code=readFileSync(new URL('../src/cognition.js',import.meta.url),'utf8');
 const legacy=code.match(/export const TRINITY_LOYALTY_OATH=`([\s\S]*?)`;/u);
 assert.ok(legacy);
 assert.equal(canonicalOath,legacy[1]);
 for(const q of ['Prísaha basterixovo','kde je prísaha','/prisaha','Ukáž mi prísahu']){
  const r=await send(q);assert.equal(r.status,200,q);const d=await r.json();assert.equal(d.status,'handbook-text');assert.ok(d.text.startsWith(canonicalOath));assert.deepEqual(d.actionReceipts,[]);assert.match(d.text,/Trinity\/src\/cognition.js/);
 }
 assert.match(getHandbookContext('access-portal'),/PRÍSAHA VERNOSTI, PRAVDY A OCHRANY/);
});
test('verified primary owner is recognized, additional owner and anonymous are not treated as Basterix',async()=>{
 const own=await (await send('Kto som ja?')).json();assert.match(own.text,/Si Basterix/);assert.doesNotMatch(own.text,/owner@example.test/);
 const additional=await (await send('Kto som ja?',other)).json();assert.match(additional.text,/Nemám však dôkaz/);assert.doesNotMatch(additional.text,/Si Basterix/);
 assert.equal((await send('Kto som ja?',{})).status,403);
 assert.equal((await send('Kto som ja?',other,{}, {VERIFIED_FOUNDING_OWNER:true})).status,400);
 const d=await (await send('Co spravíš pre basterixa')).json();assert.match(d.text,/šetriť čas a náklady/);assert.deepEqual(d.actionReceipts,[]);
});
test('ordinary model context receives only server-verified identity flag and exact oath',async()=>{
 for(const [who,isPrimary] of [[main,true],[other,false]]){
  let prompt;const r=await send('Vysvetli pojem strojové učenie',who,{AI:{run:async(_,x)=>{prompt=x.messages[0].content;return {response:'Ide o učenie sa z dát.'}}}});
  assert.equal(r.status,200);assert.ok(prompt.includes(canonicalOath));assert.equal(prompt.includes('Server-verified primary project-owner session:'),isPrimary);assert.doesNotMatch(prompt,/owner@example.test|other@example.test/);
 }
});
