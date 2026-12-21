import test from 'node:test';
import assert from 'node:assert/strict';
import {ownerGateway, loginPrompt} from '../src/owner-gateway.mjs';
const origin='https://auru.space', email='owner@example.test';
const api='/api/assistant/connectors/meta';
const verify=async(_r,_e,_ctx,_f,report)=>{report('edge',email);return true};
const legacy={fetch:r=>new Response(new URL(r.url).pathname)};
function check(path,{cookie='',method='GET',user=email,edge=verify,site=origin}={}){
  return ownerGateway(new Request(origin+path,{method,headers:{cookie,origin:site}}),
    {ACCESS_OWNER_EMAIL:email},{},legacy,async()=>({role:'owner',email:user}),()=>true,edge);
}
test('exact Meta paths, methods, matching owner, origin and retry shell',async()=>{
 for(const page of ['/meta-connect.js','/connect/meta',api+'/callback'])assert.equal(await (await check(page)).text(),page);
 assert.equal(await check(api+'/other'),null);
 assert.equal((await check(api)).status,401);
 assert.equal((await check(api,{cookie:'fixture',edge:async()=>false})).status,403);
 assert.equal((await check(api,{cookie:'fixture',user:'other@example.test'})).status,403);
 assert.equal((await check(api,{cookie:'fixture'})).status,200);
 for(const op of ['/start','/verify','/complete']){
   assert.equal((await check(api+op,{cookie:'fixture',method:'POST',site:'https://other.invalid'})).status,403);
   assert.equal((await check(api+op,{cookie:'fixture',method:'POST'})).status,200);
 }
});
test('root offers sign-in without granting access',async()=>{
 const failure=new Response(null,{status:403});
 const r=loginPrompt(new Request(origin,{headers:{accept:'text/html'}}),failure);
 assert.equal(r.status,403);
 assert.match(await r.text(),/Prihlásiť sa/);
 assert.equal(loginPrompt(new Request(origin+api),failure),failure);
});
test('Agent OS requires Access plus the same signed-in owner',async()=>{
 const path='/api/agent-os';
 assert.equal((await check(path)).status,401);
 assert.equal((await check(path,{cookie:'fixture',edge:async()=>false})).status,403);
 assert.equal((await check(path,{cookie:'fixture',user:'other@example.test'})).status,403);
 assert.equal((await check(path,{cookie:'fixture'})).status,200);
 assert.equal((await check(path+'/think',{method:'POST',cookie:'fixture'})).status,200);
 assert.equal(await check(path+'/unknown'),null);
});
