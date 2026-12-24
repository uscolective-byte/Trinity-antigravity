import assert from 'node:assert/strict';
import test from 'node:test';
import { serveClassicRecovery } from '../src/main-classic-recovery.mjs';

const env = { TRINITY_CLASSIC_OWNER_PREVIEW:'true', ACCESS_OWNER_EMAIL:'owner@example.test' };
const edge = async (_req, _env, _ctx, _fetch, found) => { found('edge','owner@example.test'); return true; };
const noEdge = async () => false;
const owner = async () => ({role:'owner',email:'owner@example.test'});
const isOwner = (_, email) => email === 'owner@example.test';
let requested;
const legacy = { fetch: async request => { requested = new URL(request.url); return new Response('legacy'); } };
const call = (path, { config=env, method='GET', verifier=edge, auth=owner }={}) =>
  serveClassicRecovery(new Request('https://auru.space'+path,{method}),config,{},legacy,auth,isOwner,verifier);

test('classic recovery is opt-in and does not change the root or active chat route', async () => {
  for (const path of ['/', '/api/chat', '/api/workspace/chat', '/api/auth/register', '/api/ghost/envelope','/api/ghost/inbox','/api/assistant/domains/seed-20','/api/assistant/hustle/linkedin/config']) {
    assert.equal(await call(path),null,path);
  }
  assert.equal(await call('/classic',{config:{ACCESS_OWNER_EMAIL:env.ACCESS_OWNER_EMAIL}}),null);
});

test('classic shell and assets require a verified owner and reuse the exact existing legacy entry', async () => {
  assert.equal((await call('/classic',{verifier:noEdge})).status,403);
  assert.equal((await call('/ghost-crypto.js',{verifier:noEdge})).status,403);
  assert.equal((await call('/classic',{verifier:async(_a,_b,_c,_d,found)=>{found('edge','admin@example.test');return true;}})).status,403);
  const served = await call('/classic?mode=omni-dev&device=mobile');
  assert.equal(served.status,200);
  assert.equal(requested.pathname,'/');
  assert.equal(requested.search,'');
  assert.equal(served.headers.get('cache-control'),'private, no-store');
});

test('data routes require both matching owner layers and never pass a domain seed switch', async () => {
  assert.equal((await call('/api/assistant/domains',{auth:async()=>({role:'admin',email:'owner@example.test'})})).status,403);
  assert.equal((await call('/api/assistant/domains',{auth:async()=>({role:'owner',email:'other@example.test'})})).status,403);
  assert.equal((await call('/api/assistant/domains',{method:'POST'})).status,405);
  assert.equal((await call('/api/assistant/domains?auto_seed=1&search=auru')).status,200);
  assert.equal(requested.searchParams.has('auto_seed'),false);
  assert.equal(requested.searchParams.get('search'),'auru');
});

test('classic root and the modern chat adapter are independently gated and owner scoped', async () => {
  const calls = [];
  const config = {...env,TRINITY_CLASSIC_HOME:'true',REBUILD_PORTAL_CORE:{
    async fetch(request) {
      calls.push(request.url);
      assert.equal(request.headers.get('origin'),'https://auru.space');
      assert.deepEqual(await request.json(),{message:'Test readiness'});
      return Response.json({status:'generated-text',text:'Verified test response'});
    },
  }};
  assert.equal((await call('/',{config,verifier:noEdge})).status,403);
  const home=await call('/?mode=omni-dev',{config});
  assert.equal(home.status,200);
  assert.equal(home.headers.get('x-trinity-classic-mode'),'owner-home');
  assert.equal(requested.pathname,'/');
  assert.equal(requested.search,'');
  assert.equal((await call('/api/ops/dev-login',{config,method:'POST'})).status,403);
  assert.equal((await call('/api/auth/register',{config,method:'POST'})).status,403);
  const bridge=(origin='https://auru.space', auth=owner) =>
    serveClassicRecovery(new Request('https://auru.space/api/assistant/chat/stream',{
      method:'POST',headers:{origin,'content-type':'application/json'},
      body:JSON.stringify({message:'Test readiness',session:'not-forwarded',remember:true,allow_files:true,engine:'local'}),
    }),config,{},legacy,auth,isOwner,edge);
  assert.equal((await bridge('https://other.invalid')).status,403);
  assert.equal((await bridge('https://auru.space',async()=>({role:'admin',email:'owner@example.test'}))).status,403);
  assert.deepEqual(calls,[]);
  const result=await bridge();
  assert.equal(result.status,200);
  assert.match(result.headers.get('content-type'),/^application\/x-ndjson/);
  assert.equal(await result.text(),'{"type":"delta","text":"Verified test response"}\n');
  assert.deepEqual(calls,['https://auru.space/api/workspace/chat']);
});

test('Classic uses the shared direct chat with owner evidence and no delegated inference', async () => {
  const config = {...env, TRINITY_CLASSIC_HOME:'true', TRINITY_MAIN_CHAT_DIRECT:'true',
    ACCESS_AUDIENCE:'owner-aud', DB:{prepare:()=>({first:async()=>null})}};
  const ctx={access:{aud:'owner-aud',getIdentity:async()=>({email:'owner@example.test'})}};
  const request = new Request('https://auru.space/api/assistant/chat/stream',{
    method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},
    body:JSON.stringify({message:'/automatizácia'}),
  });
  const {serveProductionWorkspace} = await import('../src/main-core-routing.mjs');
  const {default: workspace} = await import('../src/index.rebuild.js');
  const reply=await serveClassicRecovery(request,config,ctx,legacy,owner,isOwner,edge,
    input => serveProductionWorkspace(input,config,ctx,workspace));
  assert.equal(reply.status,200);
  assert.match((await reply.json()).text,/neviem overiť/);
});

test('classic chat invokes the same local workspace handler when unification is enabled', async () => {
  const {serveProductionWorkspace} = await import('../src/main-core-routing.mjs');
  const {default: workspace} = await import('../src/index.rebuild.js');
  const config = {...env,ACCESS_AUDIENCE:'prod-fixture',TRINITY_CLASSIC_HOME:'true',TRINITY_UNIFIED_CORE:'true',
    REBUILD_PORTAL_CORE:{fetch(){assert.fail('classic chat must not forward to the separate Worker');}}};
  const ctx = {access:{aud:'prod-fixture',getIdentity:async()=>({email:'owner@example.test'})}};
  const request = new Request('https://auru.space/api/assistant/chat/stream',{
    method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},
    body:JSON.stringify({message:'Koľko je 6 krát 7?'}),
  });
  const result = await serveClassicRecovery(request,config,ctx,legacy,owner,isOwner,edge,
    input => serveProductionWorkspace(input,config,ctx,workspace));
  assert.equal(result.status,200);
  const event = JSON.parse(await result.text());
  assert.equal(event.type,'delta');
  assert.match(event.text,/42/);
});

test('classic shell assets include style.css and app.js and chat draft survives reload', async () => {
  const config = {...env,TRINITY_CLASSIC_HOME:'true'};
  for (const path of ['/style.css','/app.js','/chat.css','/chat.js']) {
    assert.equal((await call(path,{config})).status,200,path);
    assert.equal(requested.pathname,path);
  }
  const {readFile} = await import('node:fs/promises');
  const html = await readFile(new URL('../public/assistant/chat.html',import.meta.url),'utf8');
  const js = await readFile(new URL('../public/assistant/chat.js.txt',import.meta.url),'utf8');
  assert.match(html,/<form id="chat-form" method="dialog">/);
  assert.match(js,/trinity-chat-message-draft/);
  assert.match(js,/sessionStorage\.getItem\(chatDraftKey\)/);
  assert.match(js,/sessionStorage\.removeItem\(chatDraftKey\)/);
});

test('classic draft survives a same-tab reload and storage restrictions do not block typing',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {runInNewContext}=await import('node:vm');
  const source=await readFile(new URL('../public/assistant/chat.js.txt',import.meta.url),'utf8');
  const start=source.indexOf('const chatDraftKey=');
  const end=source.indexOf("\n$('message').onkeydown",start);
  assert.ok(start>=0&&end>start);
  const block=source.slice(start,end);
  const data=new Map();
  const storage={
    getItem:key=>data.get(key),
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key),
  };
  function open(sessionStorage){
    const message={value:''};
    let resizes=0;
    message.addEventListener=(_type,listener)=>{message.type=text=>{message.value=text;listener();};};
    runInNewContext(block,{$:()=>message,sessionStorage,resizeChatInput:()=>{resizes++;}});
    return {message,resizes:()=>resizes};
  }
  const first=open(storage);
  first.message.type('Rozpísaná správa');
  assert.equal(open(storage).message.value,'Rozpísaná správa');
  assert.equal(open({getItem(){},setItem(){},removeItem(){}}).message.value,'');
  const blocked=open({getItem(){throw Error('disabled');},setItem(){throw Error('disabled');}});
  assert.doesNotThrow(()=>blocked.message.type('Správa v pamäti'));
  assert.equal(blocked.resizes(),1);
  first.message.type('');
  assert.equal(open(storage).message.value,'');
});

test('email report page uses the matching owner gate and permits no writes', async () => {
  let reads = 0;
  const config = { ...env, EMAIL_TRIAGE_REPORTS: {
    async fetch(input) {
      reads++;
      assert.equal(new URL(input.url).pathname, '/internal/email-triage/reports');
      assert.equal(input.method, 'GET');
      return Response.json({ items: [{ priority: 'today', category: 'refund',
        report: 'Nič nebolo zaplatené.' }] });
    }
  } };
  const path = '/classic/email-triage';
  assert.equal((await call(path, { config, verifier: noEdge })).status, 403);
  assert.equal((await call(path, { config, auth: async () => ({ role: 'owner', email: 'alias@example.test' }) })).status, 403);
  assert.equal((await call(path, { config, auth: async () => ({ role: 'admin', email: env.ACCESS_OWNER_EMAIL }) })).status, 403);
  assert.equal((await call(path, { config, method: 'POST' })).status, 405);
  assert.equal((await call(path)).status, 503);
  assert.equal(reads, 0);
  const allowed = await call(path, { config });
  assert.equal(allowed.status, 200);
  assert.match(await allowed.text(), /Nič nebolo zaplatené/);
  assert.equal(reads, 1);
});

test('Access owner without matching classic cookie enters verified workspace once',async()=>{
  const config={...env,TRINITY_CLASSIC_HOME:'true',TRINITY_UNIFIED_CORE:'true'};
  for(const auth of [async()=>null,async()=>{throw Error()},async()=>({role:'owner',email:'other@example.test'})]){
    const r=await call('/?next=https://example.test',{config,auth});
    assert.equal(r.status,303);
    assert.equal(r.headers.get('location'),'https://auru.space/workspace');
    assert.equal(r.headers.get('set-cookie'),null);
    assert.equal(await call('/workspace',{config,auth}),null);
    assert.equal((await call('/',{config,auth,verifier:noEdge})).status,403);
    assert.equal((await call('/api/auth/me',{config,auth})).status,403);
  }
  assert.equal((await call('/',{config})).status,200);
});
