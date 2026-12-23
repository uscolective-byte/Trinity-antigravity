import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionEvidence, connectionState } from '../src/rebuild-connection-status.mjs';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import portal from '../src/index.rebuild.js';
const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'test',OPENAI_API_KEY:'sk-not-a-real-secret',TRINITY_GITHUB_ISSUES_TOKEN:'private-test-value',TRINITY_BROWSER:{fetch:()=>assert.fail('never call provider')}};
const ctx={access:{aud:'test',getIdentity:async()=>({email:'owner@example.test'})}};
test('manifest never contains credentials or unverified live status',()=>{
 const data=connectionEvidence(env);assert.ok(Object.values(data).every(v=>typeof v==='boolean'));
 assert.equal(connectionState(data,'GitHub'),'configured-unverified');
 assert.equal(connectionState(data,'Browser workspace'),'configured-unverified');
 assert.equal(connectionState(data,'Vercel'),'not-configured-in-checked-bindings');
 assert.equal(connectionState(data,'Instagram'),'not-checked');
 assert.equal(connectionState({GitHub:'verified'},'GitHub'),'not-checked');
 assert.doesNotMatch(JSON.stringify(data),/sk-not-a-real-secret|private-test-value/);
});
test('gateway sends only sanitized data to settings, not execution bindings',async()=>{
 const workspace={fetch:async(req,scoped)=>{
  assert.equal(scoped.OPENAI_API_KEY,undefined);assert.equal(scoped.TRINITY_BROWSER,undefined);
  assert.equal(scoped.CONNECTOR_READINESS.OpenAI,true);
  return portal.fetch(req,scoped,ctx);
 }};
 const result=await serveProductionWorkspace(new Request('https://auru.space/settings'),env,ctx,workspace);
 assert.equal(result.status,200);const body=await result.text();
 assert.match(body,/configured-unverified/);
 assert.match(body,/not-checked/);
 assert.doesNotMatch(body,/sk-not-a-real-secret|private-test-value/);
});
test('anonymous connection data is not disclosed',async()=>{
 const result=await serveProductionWorkspace(new Request('https://auru.space/settings'),env,{},portal);
 assert.equal(result.status,403);assert.doesNotMatch(await result.text(),/configured-unverified|private-test-value/);
});
test('non-settings gateway routes never receive the manifest',async()=>{
 const result=await serveProductionWorkspace(new Request('https://auru.space/workspace'),env,ctx,{fetch:async(req,scoped)=>{
  assert.equal(scoped.CONNECTOR_READINESS,undefined);return Response.json({ok:true});
 }});
 assert.equal(result.status,200);
});
test('workroom only prepares explicit user-click HTTPS link; no provider dispatch',async()=>{
 const send=(message,context=ctx)=>portal.fetch(new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message})}),{...env,REBUILD_MODE:'access-portal',AI:{run:()=>assert.fail('never invoke inference')}},context);
 const ready=await (await send('/open https://github.com/cloudflare/workers-sdk')).json();
 assert.equal(ready.next,'workspace-link');assert.equal(ready.source.url,'https://github.com/cloudflare/workers-sdk');assert.deepEqual(ready.actionReceipts,[]);
 for(const u of ['javascript:alert(1)','http://github.com','https://127.0.0.1/','https://github.com/?token=a','https://user@github.com','https://host.internal','https://github.com/#x']){
  const x=await (await send('/open '+u)).json();assert.equal(x.next,undefined,u);
 }
 assert.equal((await send('/open https://github.com',{})).status,403);
});
test('workroom client is parseable and uses explicit links plus local language preference',async()=>{
 const response=await portal.fetch(new Request('https://auru.space/assets/chat.js'),{...env,REBUILD_MODE:'access-portal'},ctx);
 assert.equal(response.status,200);const js=await response.text();
 assert.doesNotThrow(()=>new Function(js));
 assert.match(js,/shortcut\.rel = 'noopener noreferrer'/);
 assert.match(js,/trinity\.workspace-language\.v1/);
 const page=await (await portal.fetch(new Request('https://auru.space/'),{...env,REBUILD_MODE:'access-portal'},ctx)).text();
 assert.match(page,/id="workspace-language"/);assert.match(page,/data-compose="\/verify-tools"/);
});
