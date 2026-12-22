import test from 'node:test';
import assert from 'node:assert/strict';
import {advisoryTeam} from '../src/advisory-team.mjs';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import portal from '../src/index.rebuild.js';

test('workspace uses one registered role only after Access and origin checks',async()=>{
 const origin='https://auru.space';
 const env={CHAT_MODEL:'@cf/fixture',TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'test',
   AI:{async run(model,input){ calls++; prompt=input.messages.at(-1).content; return {response:'Návrh API'}; }}};
 const ctx={access:{aud:'test',getIdentity:async()=>({email:env.ACCESS_OWNER_EMAIL})}};
 let calls=0,prompt='';
 const send=(message,context=ctx,site=origin)=>serveProductionWorkspace(new Request(origin+'/api/workspace/chat',{
   method:'POST',headers:{origin:site,'content-type':'application/json'},body:JSON.stringify({message})
 }),env,context,portal,advisoryTeam);
 assert.equal((await send('/tim',{})).status,403);
 assert.equal((await send('/tim',ctx,'https://example.test')).status,403);
 assert.match((await (await send('/tím')).json()).text,/backend — Backend/);
 assert.match((await (await send('/agent unknown test')).json()).text,/Neznáma/);
 assert.equal(calls,0);
 const r=await send('/agent backend Navrhni API');
 assert.equal(r.status,200);
 assert.equal(calls,1);
 assert.match(prompt,/Backend vývojár/);
 assert.match(prompt,/Navrhni API/);
 assert.deepEqual((await r.json()).actionReceipts,[]);
 assert.equal((await send('/agent neo Navrhni opravu')).status,200);
 assert.equal(calls,2);
 assert.match(prompt,/Coding master/);
});
