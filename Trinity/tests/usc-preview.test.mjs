import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {nextCart,renderUSC} from '../src/rebuild-usc-preview.mjs';
function fixture(){
 const map=new Map();let writes=0;
 const bucket={put:async(k,v)=>{writes++;map.set(k,v)},get:async k=>map.has(k)?{size:map.get(k).length,text:async()=>map.get(k)}:null};
 const email='owner@example.invalid';
 const access= e=>({access:{aud:'fixture-aud',getIdentity:async()=>({email:e})}});
 const env={ACCESS_AUDIENCE:'fixture-aud',ACCESS_OWNER_EMAIL:email,DEV_PREVIEW_OWNER_EMAIL:email,DEV_SITE_PREVIEWS:bucket};
 const post=(message,origin='https://auru.space')=>new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message})});
 const stage=(request,who=email,override={})=>worker.fetch(request,{...env,REBUILD_MODE:'access-training',...override},access(who));
 const portal=(request,who=email,override={})=>worker.fetch(request,{...env,REBUILD_MODE:'access-portal',...override},access(who));
 return {email,map,bucket,env,post,stage,portal,writes:()=>writes};
}
const url='https://auru.dev/trinity-rebuild/sites/preview/usc';
test('exact authenticated workspace -> persisted dev preview -> actual HTML response',async()=>{
 const f=fixture();
 assert.equal((await f.stage(new Request(url))).status,404);
 const res=await f.portal(f.post('Trinity, vytvor web USC')); assert.equal(res.status,200);
 const reply=await res.json();assert.equal(reply.source.url,url);
 assert.equal(reply.actionReceipts.length,1);assert.equal(reply.actionReceipts[0].stored,true);
 assert.equal(f.writes(),1);
 const page=await f.stage(new Request(reply.source.url));assert.equal(page.status,200);
 const h=page.headers.get('content-security-policy');const html=await page.text();
 assert.match(html,/UNDERGROUND/);assert.match(html,/Prenájom vozidiel/);assert.match(html,/USW · Prvá kolekcia/);
 const n=h.match(/script-src 'nonce-([^']+)'/)[1];assert.ok(html.includes('nonce="'+n+'"'));assert.match(h,/connect-src 'none'/);assert.match(h,/form-action 'none'/);
 assert.equal(page.headers.get('x-robots-tag'),'noindex, nofollow');
});
test('foreign origin, additional owner and missing Access cannot write',async()=>{
 const f=fixture();
 assert.equal((await f.portal(f.post('/web-preview usc','https://other.invalid'))).status,403);
 assert.equal((await worker.fetch(f.post('/web-preview usc'),{...f.env,REBUILD_MODE:'access-portal'},{})).status,403);
 const r=await f.portal(f.post('/web-preview usc'),'extra@example.invalid',{ACCESS_ADDITIONAL_OWNERS:'extra@example.invalid'});
 assert.equal((await r.json()).actionReceipts.length,0); assert.equal(f.writes(),0);
});
test('missing dev binding never claims success',async()=>{
 const f=fixture();const r=await f.portal(f.post('/web-preview usc'),f.email,{DEV_SITE_PREVIEWS:undefined});
 const j=await r.json();assert.equal(j.actionReceipts.length,0);assert.match(j.text,/nie je pripojené/);assert.equal(f.writes(),0);
});
test('read-back mismatch does not produce receipt',async()=>{
 const f=fixture();const r=await f.portal(f.post('/web-preview usc'),f.email,{DEV_SITE_PREVIEWS:{put:async()=>{},get:async()=>({size:2,text:async()=>'{}'})}});
 const j=await r.json();assert.equal(j.actionReceipts.length,0);assert.match(j.text,/nepodarilo overiť/);
});
test('preview requires canonical owner and exact route, denies queries and unsafe methods',async()=>{
 const f=fixture();await f.portal(f.post('/web-preview usc'));
 assert.equal((await f.stage(new Request(url),'extra@example.invalid',{ACCESS_ADDITIONAL_OWNERS:'extra@example.invalid'})).status,403);
 assert.equal((await f.stage(new Request(url),f.email,{DEV_PREVIEW_OWNER_EMAIL:''})).status,403);
 assert.equal((await f.stage(new Request(url+'?x=1'))).status,404);
 assert.equal((await f.stage(new Request(url,{method:'POST'}))).status,405);
 assert.equal((await f.portal(new Request('https://auru.space/sites/preview/usc'))).status,404);
 f.map.set('generated-preview/v1/usc.json','<script>bad()</script>');
 assert.equal((await f.stage(new Request(url))).status,503);
});
test('cart quantities bounded, unknown SKU and bulk deltas rejected',()=>{
 let c={};c=nextCart(c,'hoodie',1);c=nextCart(c,'set',1);assert.deepEqual(c,{hoodie:1,set:1});
 c=nextCart(c,'hoodie',-1);assert.deepEqual(c,{set:1});assert.equal(nextCart(c,'evil',1),c);assert.equal(nextCart(c,'tee',100),c);
 for(let i=0;i<20;i++)c=nextCart(c,'set',1);assert.deepEqual(c,{set:9});
 assert.throws(()=>renderUSC('invalid"'));assert.ok(!renderUSC('10000000-0000-4000-8000-000000000001').includes('type="submit"'));
});
test('rendered script executes actual add/remove/clear handlers against DOM fixture',async()=>{
 const vm=await import('node:vm');
 const element=()=>({textContent:'',children:[],dataset:{},listeners:{},replaceChildren(){this.children=[]},append(...nodes){this.children.push(...nodes)},setAttribute(){},addEventListener(e,fn){this.listeners[e]=fn}});
 const status=element(),list=element(),clear=element(),buttons=['hoodie','cargo','tee','set'].map(add=>({...element(),dataset:{add}}));
 const document={getElementById:id=>({'cart-status':status,'cart-items':list,'clear-cart':clear})[id],querySelectorAll:()=>buttons,createElement:()=>element()};
 const html=renderUSC('10000000-0000-4000-8000-000000000001');
 const code=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
 vm.runInNewContext(code,{document});
 assert.match(status.textContent,/^0 /);buttons[0].listeners.click();buttons[3].listeners.click();
 assert.match(status.textContent,/^2 /);assert.equal(list.children.length,2);
 list.children[0].children[0].listeners.click();assert.match(status.textContent,/^1 /);
 clear.listeners.click();assert.match(status.textContent,/^0 /);
});

test('production workspace gateway passes only the isolated bucket to the chat and succeeds end-to-end',async()=>{
 const f=fixture();
 const env={...f.env,TRINITY_UNIFIED_CORE:'true',ARTIFACTS:{},R2:{}};
 const ctx={access:{aud:'fixture-aud',getIdentity:async()=>({email:f.email})}};
 let scoped;const portal={fetch:(request,scope,context)=>{scoped=scope;return worker.fetch(request,scope,context)}};
 const response=await serveProductionWorkspace(f.post('Trinity, vytvor web USC'),env,ctx,portal);
 assert.equal(response.status,200);assert.equal(response.headers.get('x-trinity-workspace-runtime'),'main-worker');
 const json=await response.json();assert.equal(json.source.url,url);assert.equal(json.actionReceipts[0].stored,true);
 assert.equal(scoped.DEV_SITE_PREVIEWS,f.bucket);assert.equal(scoped.ARTIFACTS,undefined);assert.equal(scoped.R2,undefined);
 assert.equal((await f.stage(new Request(url))).status,200);
 await serveProductionWorkspace(new Request('https://auru.space/settings'),env,ctx,portal);
 assert.equal(scoped.DEV_SITE_PREVIEWS,undefined);
});
