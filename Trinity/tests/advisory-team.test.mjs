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

test('Anderson uses local campaign arithmetic and never dispatches a payment',async()=>{
 const run=async task=>(await (await advisoryTeam('/agent anderson kampan '+task,()=>assert.fail())).json());
 assert.ok((await run('201 200 2')).text.includes('1.01 €'));
 const result=await run('5000 20000 10');
 assert.match(result.text,/4.00×.*5.00 €.*150.00 €/s);
 assert.deepEqual(result.actionReceipts,[]);
 assert.match((await run('0 0 0')).text,/neurčené/);
 assert.match((await run('1 -1 3')).text,/Použi/);
 const draft=await advisoryTeam('/agent anderson Navrhni robot',m=>{assert.match(m,/Trinity Anderson/);return Response.json({status:'generated-text',text:'Advisory design.',verifiedAction:false,actionReceipts:[]});});
 assert.equal((await draft.json()).source.state,'draft');
});
