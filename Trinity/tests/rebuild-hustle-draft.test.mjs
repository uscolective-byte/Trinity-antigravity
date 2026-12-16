import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import draft from '../src/rebuild-hustle-draft.mjs';

const origin = 'https://auru.dev';
const stageUrl = origin + '/trinity-rebuild/learn/hustle?exercise=miniweb';
const ctx = { access: { aud: 'stage-test' } };
const env = {REBUILD_MODE:'access-training', ACCESS_AUDIENCE:'stage-test'};
const exercise = (bindings = {}, context = ctx) =>
  portal.fetch(new Request(stageUrl), {...env, ...bindings}, context);

test('authenticated staging exercise uses one fixed service request', async () => {
  const result = await exercise({HUSTLE_TRAINING_DRAFT:{fetch: (req) => {
    assert.equal(req.url, 'https://hustle-draft.internal/internal/training/miniweb');
    assert.equal(req.method, 'GET');
    assert.equal(req.headers.has('cookie'), false);
    return draft.fetch(req);
  }}});
  assert.equal(result.status, 200);
  const html = await result.text();
  assert.match(html, /Meno, Telefón, Druh opravy/);
  assert.match(html, /Utorok, Štvrtok/);
  assert.match(html, /Nič nebolo odoslané/);
});

test('missing Access, missing service and fake action receipts fail closed', async () => {
  const never = {fetch: () => assert.fail('Unexpected service call')};
  assert.equal((await exercise({HUSTLE_TRAINING_DRAFT:never}, {})).status,403);
  assert.equal((await exercise()).status,503);
  const data = await (await draft.fetch(new Request('https://internal/internal/training/miniweb'))).json();
  const fake = {fetch: async () => Response.json({...data,actionReceipts:[{sent:true}]})};
  assert.equal((await exercise({HUSTLE_TRAINING_DRAFT:fake})).status,503);
});

test('specialist has no public chat, payment, outbound or mutation endpoint', async () => {
  for (const [path,method] of [['/','GET'],['/send','POST'],['/payment','POST'],
    ['/internal/training/miniweb','POST'],['/internal/training/miniweb?send=1','GET']]) {
    const r = await draft.fetch(new Request('https://internal' + path,{method}));
    assert.equal(r.status,404);
  }
  const prod = {REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'prod-test',ACCESS_OWNER_EMAIL:'owner@example.test',
    HUSTLE_TRAINING_DRAFT:{fetch: () => assert.fail('Unexpected service call')}};
  const r = await portal.fetch(new Request('https://auru.space/learn/hustle?exercise=miniweb'),prod,
    {access:{aud:'prod-test', getIdentity:async()=>({email:'owner@example.test'})}});
  assert.equal(r.status,200);
  assert.doesNotMatch(await r.text(),/cvičný návrh miniwebu/);
});
