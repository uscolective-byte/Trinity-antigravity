import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {publishUSCRetest,serveUSCRetest} from '../src/rebuild-usc-retest.mjs';
function fixture(){
 const map=new Map();let writes=0,modelCalls=0;
 const bucket={put:async(k,v,options)=>{if(options?.onlyIf&&map.has(k))return null;writes++;map.set(k,v);return {};},get:async k=>map.has(k)?{size:map.get(k).length,text:async()=>map.get(k)}:null};
 const email='owner@example.invalid';
 const access= e=>({access:{aud:'fixture-aud',getIdentity:async()=>({email:e})}});
 const env={ACCESS_AUDIENCE:'fixture-aud',ACCESS_OWNER_EMAIL:email,DEV_PREVIEW_OWNER_EMAIL:email,DEV_SITE_PREVIEWS:bucket};
 const post=(message='/web-preview usc-retest',origin='https://auru.space')=>new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message})});
 const stage=(request,who=email,override={})=>worker.fetch(request,{...env,REBUILD_MODE:'access-training',...override},access(who));
 const portal=(request,who=email,override={})=>worker.fetch(request,{...env,REBUILD_MODE:'access-portal',...override},access(who));
 return {email,map,bucket,env,post,stage,portal,writes:()=>writes,access};
}
test('real main gateway to storage, six distinct URLs and actual WebP bytes',async()=>{
 const f=fixture(),env={...f.env,TRINITY_UNIFIED_CORE:'true'};
 const r=await serveProductionWorkspace(f.post(),env,f.access(f.email),worker);
 const j=await r.json();assert.equal(r.status,200);assert.equal(j.actionReceipts[0].stored,true);
 assert.equal(j.actionReceipts[0].generator,'template-fallback');
 assert.match(j.text,/Samostatná tvorba modelom neprešla/);
 const root=j.source.url.replace(/home$/,'');
 const titles=new Set();
 for(const p of ['home','people','mobility','shop','cart','contact']){
  const page=await f.stage(new Request(root+p));assert.equal(page.status,200,p);
  const html=await page.text();titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
  assert.match(page.headers.get('content-security-policy'),/img-src 'self'/);
  assert.match(html,/visuals.webp/);assert.match(html,/SÚKROMNÝ DEMO WEB/);
  for(const n of ['home','people','mobility','shop','cart','contact'])assert.ok(html.includes('href="'+new URL(root+n).pathname+'"'));
 }
 assert.equal(titles.size,6);
 const img=await f.stage(new Request(root+'visuals.webp'));assert.equal(img.status,200);
 assert.equal(img.headers.get('content-type'),'image/webp');const bytes=Buffer.from(await img.arrayBuffer());
 assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 assert.ok(bytes.length>100000);
 const second=await (await f.portal(f.post())).json();assert.notEqual(second.source.url,j.source.url);assert.equal(f.writes(),2);
 assert.equal((await f.stage(new Request(j.source.url))).status,200);
});
test('model-produced valid plan persists and is visible; invalid output is honestly fallback',async()=>{
 const f=fixture();
 const good={headline:'Môj jedinečný návrh',intro:'Koncept troch služieb.',people:'Koncept pracovných príležitostí.',mobility:'Koncept mestskej mobility.',shop:'Koncept mestského oblečenia.'};
 const a=await publishUSCRetest(f.bucket,{ownerVerified:true,requestOrigin:'https://auru.space',generateCopy:async()=>JSON.stringify(good)});
 assert.equal(a.receipt.generator,'model');
 assert.match(await (await serveUSCRetest(new Request(a.url),f.bucket,{ownerVerified:true})).text(),/Môj jedinečný návrh/);
 const b=await publishUSCRetest(f.bucket,{ownerVerified:true,requestOrigin:'https://auru.space',generateCopy:async()=>JSON.stringify({...good,headline:'<script>alert(1)</script>'})});
 assert.equal(b.receipt.generator,'template-fallback');
 assert.doesNotMatch(await (await serveUSCRetest(new Request(b.url),f.bucket,{ownerVerified:true})).text(),/<script>alert/);
});
test('access and method constraints, no model call or storage for unauthorized identity',async()=>{
 const f=fixture();let calls=0;
 const no=await publishUSCRetest(f.bucket,{ownerVerified:false,requestOrigin:'https://auru.space',generateCopy:async()=>{calls++}});
 assert.equal(no.state,'owner-required');assert.equal(calls,0);assert.equal(f.writes(),0);
 assert.equal((await f.portal(f.post('/web-preview usc-retest','https://other.invalid'))).status,403);
 const result=await (await f.portal(f.post())).json();const root=result.source.url.replace(/home$/,'');
 for(const p of ['home','visuals.webp'])assert.equal((await f.stage(new Request(root+p),'other@example.invalid')).status,403);
 assert.equal((await f.stage(new Request(root+'home?bad=1'))).status,404);
 assert.equal((await f.stage(new Request(root+'home',{method:'POST'}))).status,405);
 assert.equal((await f.stage(new Request(root+'admin'))).status,404);
});
test('storage failure and readback mismatch never claim success',async()=>{
 const p={ownerVerified:true,requestOrigin:'https://auru.space'};
 for(const bucket of [null,{put:async()=>{throw Error('failure')},get:async()=>null},{put:async()=>null,get:async()=>null}]){
  const r=await publishUSCRetest(bucket,p);assert.notEqual(r.state,'stored-private-preview');assert.equal(r.receipt,undefined);
 }
});
