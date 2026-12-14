import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const {handleHustlePilot,handleHustleOsStatus} = await import(pathToFileURL(root+'src/hustle-os-pilot.js'));
const {default:coordinator} = await import(pathToFileURL(root+'hustle-os/src/os.js'));
const owner={id:'owner-test',role:'owner'};
const origin='https://staging.example';
const payload={latitude:48.15,longitude:17.1,radiusMeters:3000};
const request=(method='POST',data=payload,from=origin)=>new Request(origin+'/api/assistant/hustle/os/pilot',{
  method,headers:{'Content-Type':'application/json',Origin:from},...(method==='GET'?{}:{body:JSON.stringify(data)})
});
const json=Response.json;
function setup({events=true,send=false}={}) {
 let calls=0,limits=0;
 const scout={fetch:()=>json({ok:true,businesses:[{}],provider:'fixture'})};
 const ledger={fetch:async(url)=>url.includes('/record')?json({saved:true}):json({events:events?[
  {kind:'scout.completed',units:1},{kind:'product.drafted'},{kind:'comms.drafted'}]:[]})};
 const product={fetch:()=>json({recorded:true,artifact:{status:'draft',offer:{title:'Fixture'}}})};
 const comms={fetch:()=>json({recorded:true,artifact:{sent:send,dispatch_enabled:false}})};
 const stage={TRINITY_ENV:'staging',HUSTLE_OS:{fetch:(url,init)=>{
   calls++; assert.equal(init.redirect,'manual');
   return coordinator.fetch(new Request(url,init),{HUSTLE:scout,LEDGER:ledger,PRODUCT:product,COMMS:comms});
 }}};
 return {stage,calls:()=>calls,limits:()=>limits,limit:async()=>{limits++;}};
}
test('owner can run one draft-only pilot through the real coordinator',async()=>{
 const x=setup();const r=await handleHustlePilot(request(),x.stage,owner,x.limit);
 const data=await r.json(); assert.equal(r.headers.get('cache-control'),'no-store');
 assert.equal(data.discovery.count,1); assert.equal(data.sent,false);
 assert.equal(data.events.length,3); assert.equal(x.calls(),1);assert.equal(x.limits(),1);
});
test('GET has no side effects; production, non-owner and cross-origin fail closed',async()=>{
 const x=setup(); assert.equal((await (await handleHustlePilot(request('GET'),x.stage,owner,x.limit)).json()).available,true);
 for(const [req,env,user,status] of [
  [request(),{...x.stage,TRINITY_ENV:'production'},owner,404],
  [request(),x.stage,{role:'admin'},403],
  [request(),x.stage,{role:'guest'},403],
  [request('POST',payload,'https://other.example'),x.stage,owner,403],
  [request('POST',{...payload,recipient:'forbidden'}),x.stage,owner,400],
  [request('POST',{...payload,radiusMeters:10001}),x.stage,owner,400]
 ]) await assert.rejects(handleHustlePilot(req,env,user,x.limit),e=>e.status===status);
 assert.equal(x.calls(),0);assert.equal(x.limits(),0);
});
test('never returns verified success without receipts or if sent',async()=>{
 for(const bad of [{events:false},{send:true}]){
  const x=setup(bad);
  await assert.rejects(handleHustlePilot(request(),x.stage,owner,x.limit),e=>e.status===503);
  assert.equal(x.calls(),1);
 }
});
test('the portal wires the restricted pilot and the separate production read-only binding',()=>{
 const read=p=>fs.readFileSync(root+p,'utf8');
 const html=read('public/assistant/chat.html');
 const js=read('public/assistant/chat.js.txt');
 assert.match(html,/id="hustle-pilot-panel"[^>]+hidden/);
 assert.match(js,/api\('\/hustle\/os\/pilot'/);
 assert.match(read('src/index.js'),/handleHustlePilot\(request,env,user,rateLimit\)/);
 assert.match(read('wrangler.staging.jsonc'),/"binding": "HUSTLE_OS"/);
 assert.match(read('wrangler.jsonc'),/"binding": "HUSTLE_OS",\s*"service": "trinity-hustle-os-production"/);
});

test('owner can verify the production catalog without writing or starting a job', async()=>{
 let calls=0;
 const env={TRINITY_ENV:'production',HUSTLE_OS:{fetch:(u,init)=>{
  calls++; assert.equal(u,'https://hustle-os.internal/catalog'); assert.equal(init.method,'GET');
  return coordinator.fetch(new Request(u,init),{
   LEDGER:{fetch:(url,opts)=>{
    assert.match(url,/\/catalog$/);assert.equal(opts.method,'GET');
    return Response.json({ok:true,products:[{id:'sample'}]});
   }}
  });
 }}};
 const statusRequest=new Request('https://auru.space/api/assistant/hustle/os/status');
 await assert.rejects(handleHustleOsStatus(statusRequest,env,{role:'admin'},async()=>{}),e=>e.status===403);
 assert.equal(calls,0);
 const checked=await handleHustleOsStatus(statusRequest,env,owner,async()=>{});
 assert.equal(checked.status,200);
 assert.deepEqual(await checked.json(),{available:true,state:'catalog_verified',product_count:1});
 assert.equal(calls,1);
 await assert.rejects(handleHustlePilot(request(),env,owner,async()=>{}),e=>e.status===404);
 assert.equal(calls,1);
 const failure=await handleHustleOsStatus(statusRequest,{HUSTLE_OS:{fetch:()=>Response.json({ok:true})}},owner,async()=>{});
 assert.equal(failure.status,503);
 assert.deepEqual(await failure.json(),{available:false,state:'unverified'});
});
