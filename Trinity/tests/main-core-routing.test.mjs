import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import { forwardProductionCore, serveMainWorkerChat } from '../src/main-core-routing.mjs';

test('main gateway preserves the original host, body and Access header', async () => {
  const request = new Request('https://auru.space/api/chat?test=1', {
    method: 'POST',
    headers: { origin: 'https://auru.space', 'cf-access-jwt-assertion': 'synthetic-only' },
    body: '{"message":"Hello"}',
  });
  const response = await forwardProductionCore(request, { REBUILD_PORTAL_CORE: {
    async fetch(input) {
      assert.equal(input, request);
      assert.equal(input.headers.get('cf-access-jwt-assertion'), 'synthetic-only');
      assert.equal(await input.text(), '{"message":"Hello"}');
      return new Response('protected', { status: 403 });
    },
  }});
  assert.equal(response.status, 403);
  assert.equal(await response.text(), 'protected');
});

test('only the four exact existing apex routes and unrelated hosts stay local', async () => {
  for (const path of ['/health', '/ready', '/mcp', '/connect/meta']) {
    assert.equal(await forwardProductionCore(new Request('https://auru.space' + path), {}), null);
  }
  for (const host of ['auru.dev', 'browser.auru.space', 'local.invalid']) {
    assert.equal(await forwardProductionCore(new Request('https://' + host + '/'), {}), null);
  }
  for (const path of ['/', '/mcp/', '/api/tools/execute', '/%6dcp']) {
    const response = await forwardProductionCore(new Request('https://auru.space' + path), {});
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('a provider exception fails closed rather than exposing the legacy router', async () => {
  const response = await forwardProductionCore(new Request('https://auru.space/'), {
    REBUILD_PORTAL_CORE: { fetch() { throw new Error('private-error'); } },
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'trinity-core-unavailable' });
});

test('opt-in main Worker runs the real chat handler and never delegates the request', async () => {
  const env = {
    TRINITY_MAIN_CHAT_DIRECT:'true', ACCESS_OWNER_EMAIL:'owner@example.test', ACCESS_AUDIENCE:'owner-aud',
    TRINITY_GITHUB_ISSUES_TOKEN:'do-not-project', DB:{}, OPS_TICKETS:{}, CHAT_MEMORY:{}, REBUILD_PORTAL_CORE:{fetch(){assert.fail('never forward direct chat');}},
  };
  const chat=()=>new Request('https://auru.space/api/chat',{
    method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},
    body:JSON.stringify({message:'/čas'}),
  });
  assert.equal((await serveMainWorkerChat(chat(),env,{},portal)).status,403);
  const ctx={access:{aud:'owner-aud',getIdentity:async()=>({email:'owner@example.test'})}};
  const guarded={fetch(req,scoped,context){
    assert.equal(scoped.CHAT_MEMORY,env.CHAT_MEMORY);
    for(const key of ['TRINITY_GITHUB_ISSUES_TOKEN','DB','OPS_TICKETS','REBUILD_PORTAL_CORE']) assert.ok(!(key in scoped));
    return portal.fetch(req,scoped,context);
  }};
  const result=await serveMainWorkerChat(chat(),env,ctx,guarded);
  assert.equal(result.status,200);
  assert.equal(result.headers.get('x-trinity-chat-runtime'),'main-worker');
  assert.equal((await result.json()).source.kind,'server-clock');
  assert.equal(await serveMainWorkerChat(chat(),{...env,TRINITY_MAIN_CHAT_DIRECT:'false'},ctx,portal),null);
  for(const path of ['/health','/mcp','/github','/api/chat/']) {
    assert.equal(await serveMainWorkerChat(new Request('https://auru.space'+path),env,ctx,portal),null);
  }
  assert.equal((await serveMainWorkerChat(chat(),env,ctx,{fetch(){throw Error('failed');}})).status,503);
});

test('workspace keeps the present UI when Classic is the owner home', async () => {
  const req = new Request('https://auru.space/workspace',{headers:{'cf-access-jwt-assertion':'fixture'}});
  const reply = await forwardProductionCore(req,{REBUILD_PORTAL_CORE:{fetch(input){
    assert.equal(input.url,'https://auru.space/');
    assert.equal(input.headers.get('cf-access-jwt-assertion'),'fixture');
    return new Response('protected workspace');
  }}});
  assert.equal(await reply.text(),'protected workspace');
});

test('only an authenticated owner can read the background summary', async () => {
  let reads = 0;
  const env = {
    TRINITY_MAIN_CHAT_DIRECT:'true', ACCESS_OWNER_EMAIL:'owner@example.test', ACCESS_AUDIENCE:'owner-aud',
    DB:{prepare:()=>({first:async()=>{
      reads++;
      return {details:JSON.stringify({scheduledAt:1800000000000,results:{scan:'not_configured'}})};
    }})},
  };
  const chat = ctx => serveMainWorkerChat(new Request('https://auru.space/api/chat',{
    method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},
    body:JSON.stringify({message:'/automatizacia'}),
  }),env,ctx,portal);
  assert.equal((await chat({})).status,403);
  assert.equal(reads,0);
  const response = await chat({access:{aud:'owner-aud',getIdentity:async()=>({email:'owner@example.test'})}});
  assert.match((await response.json()).text,/not_configured/);
  assert.equal(reads,1);
});

test('unified main Worker executes both chat paths with one scoped runtime and no fallback', async () => {
  const { serveProductionWorkspace } = await import('../src/main-core-routing.mjs');
  const owner = {access:{aud:'unified-aud',getIdentity:async()=>({email:'owner@example.test'})}};
  const env = {
    TRINITY_UNIFIED_CORE:'true', ACCESS_AUDIENCE:'unified-aud', ACCESS_OWNER_EMAIL:'owner@example.test',
    REVIEWED_KNOWLEDGE:{}, PC_BRIDGE_V3_SUMMARY:{}, OPS_TICKETS:{}, CHAT_MEMORY:{},
    DB:{}, TRINITY_GITHUB_ISSUES_TOKEN:'do-not-project',
    REBUILD_PORTAL_CORE:{fetch(){assert.fail('workspace must not depend on the old Worker');}},
  };
  const shared = {fetch(req, scoped, ctx) {
    for (const key of ['DB','CHAT_MEMORY','TRINITY_GITHUB_ISSUES_TOKEN','REBUILD_PORTAL_CORE']) assert.ok(!(key in scoped));
    for (const key of ['REVIEWED_KNOWLEDGE','PC_BRIDGE_V3_SUMMARY','OPS_TICKETS']) assert.equal(scoped[key],env[key]);
    return portal.fetch(req,scoped,ctx);
  }};
  const results = [];
  for (const path of ['/api/chat','/api/workspace/chat']) {
    const make = origin => new Request('https://auru.space'+path,{
      method:'POST',headers:{origin,'content-type':'application/json'},
      body:JSON.stringify({message:'Koľko je 6 krát 7?'}),
    });
    const res = await serveProductionWorkspace(make('https://auru.space'),env,owner,shared);
    assert.equal(res.status,200);
    assert.equal(res.headers.get('x-trinity-workspace-runtime'),'main-worker');
    results.push(await res.json());
    assert.equal((await serveProductionWorkspace(make('https://auru.space'),env,{},shared)).status,403);
    assert.equal((await serveProductionWorkspace(make('https://elsewhere.test'),env,owner,shared)).status,403);
    assert.equal((await serveProductionWorkspace(make('https://auru.space'),env,owner,{fetch(){throw Error('offline');}})).status,503);
  }
  assert.deepEqual(results[0],results[1]);
  assert.match(results[0].text,/42/);
  const home = await serveProductionWorkspace(new Request('https://auru.space/workspace'),env,owner,shared);
  assert.equal(home.status,200);
  const asset = await serveProductionWorkspace(new Request('https://auru.space/assets/chat.js'),env,owner,shared);
  assert.equal(asset.status,200);
  assert.match(await asset.text(),/api\/workspace\/chat/);
  for (const url of ['https://auru.space/ready','https://auru.dev/workspace']) {
    assert.equal(await serveProductionWorkspace(new Request(url),env,owner,shared),null);
  }
  assert.equal((await serveProductionWorkspace(new Request('http://auru.space/api/chat'),env,owner,shared)).status,403);
  const split = {...env,REBUILD_PORTAL_CORE:{fetch(req) {
    assert.equal(new URL(req.url).pathname,'/github');
    return new Response('GitHub adapter');
  }}};
  assert.equal(await (await serveProductionWorkspace(new Request('https://auru.space/github'),split,owner,shared)).text(),'GitHub adapter');
});
