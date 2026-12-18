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
