import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import { handleCoreRequest } from '../../packages/trinity-v2/src/lib/trinity-core-v2.mjs';
import { chatPolicy } from '../../packages/trinity-v2/src/lib/foundation.mjs';
const ctx={access:{aud:'test',getIdentity:async()=>({email:'owner@example.test'})}};
const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'test',CHAT_MODEL:'@cf/test/model',AI:{run:()=>assert.fail('explicit advice does not invoke model')}};
const send=(message,overrides={},context=ctx)=>serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message})}),{...env,...overrides},context,portal);
test('reported questions work without inference and disclose the limits',async()=>{
 for(const q of ['Môžeš mi navrhnúť nejaké komplexné vilepsenia pre teba','Cak navrhni nejaké vilepsebia','Navrhni komplexné vylepšenia pre Trinity']){
  const r=await send(q);assert.equal(r.status,200,q);const d=await r.json();assert.equal(d.status,'module-text');assert.match(d.text,/Hustle/);assert.match(d.text,/Nič som nezmenila/);assert.deepEqual(d.actionReceipts,[]);
 }
 const r=await send('Ako to umožniť aby si mohla');assert.equal(r.status,200);const d=await r.json();assert.equal(d.status,'capabilities-text');assert.match(d.text,/Nikdy sem neposielaj heslá/);
 assert.equal((await send('Navrhni vylepšenia',{},{})).status,403);
});
test('unrelated improvement question remains an ordinary model request',async()=>{
 const r=await send('Navrhni vylepšenia pre môj e-shop',{AI:{run:async()=>({response:'Zlepši navigáciu e-shopu.'})}});
 assert.equal(r.status,200);assert.equal((await r.json()).status,'generated-text');
});
test('live inference failure has safe typed reason, not raw credentials or generic silence',async()=>{
 for(const [run,reason] of [[async()=>{throw Error('private-key-should-never-be-shown')},'inference-unavailable'],[async()=>({response:''}),'invalid-inference-output']]){
  const r=await send('Vysvetli kinematiku',{AI:{run}});assert.equal(r.status,503);const d=await r.json();assert.equal(d.status,'chat-unavailable');assert.equal(d.reason,reason);assert.doesNotMatch(JSON.stringify(d),/private-key/);
 }
 const d=await handleCoreRequest({kind:'chat',message:'test'},{chat:async()=>({kind:'chat-unavailable',reason:'untrusted secret'})});
 assert.equal(d.reason,'inference-unavailable');
});
test('inference policy never asks for credentials or claims execution',()=>{
 assert.match(chatPolicy,/Never ask the user to paste a password/);assert.match(chatPolicy,/Do not tell the owner to contact himself/);
});
