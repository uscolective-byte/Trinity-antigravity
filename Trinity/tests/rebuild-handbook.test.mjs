import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';
import { trainingCases } from '../../packages/trinity-v2/src/lib/foundation.mjs';

const owner = 'owner@example.test';
const portal = { base: 'https://auru.space', prefix: '',
  env: { REBUILD_MODE: 'access-portal', ACCESS_AUDIENCE: 'fixture-prod', ACCESS_OWNER_EMAIL: owner } };
const training = { base: 'https://auru.dev', prefix: '/trinity-rebuild',
  env: { REBUILD_MODE: 'access-training', ACCESS_AUDIENCE: 'fixture-training' } };
const access = (spec, email = owner) => ({
  access: { aud: spec.env.ACCESS_AUDIENCE, getIdentity: async () => ({ email }) },
});
const fetchRoute = (spec, path, init, ctx, overrides) => worker.fetch(
  new Request(spec.base + spec.prefix + path, init), { ...spec.env, ...overrides }, ctx,
);

for (const spec of [portal, training]) {
  test(spec.env.REBUILD_MODE + ' protects the handbook and links it from the authenticated home', async () => {
    assert.equal((await fetchRoute(spec, '/handbook', {
      headers: { 'cf-access-jwt-assertion': 'fixture-not-a-verified-session' },
    })).status, 403);
    if (spec === portal) {
      assert.equal((await fetchRoute(spec, '/handbook', {}, access(spec, 'other@example.test'))).status, 403);
    }
    const home = await fetchRoute(spec, '/', {}, access(spec));
    assert.equal(home.status, 200);
    assert.ok((await home.text()).includes('href="' + spec.prefix + '/handbook"'));
    const handbook = await fetchRoute(spec, '/handbook', {}, access(spec));
    assert.equal(handbook.status, 200);
    assert.match(handbook.headers.get('content-type'), /text\/html/);
    assert.match(handbook.headers.get('cache-control'), /no-store/i);
    assert.equal((await fetchRoute(spec, '/handbook', { method: 'POST' }, access(spec))).status, 405);
    const html = await handbook.text();
    assert.match(html, /Tréningové scenáre/);
    assert.equal([...html.matchAll(/<details>/g)].length, trainingCases.length);
    for (const { title, expected } of trainingCases) {
      assert.ok(html.includes(title));
      assert.ok(html.includes(expected));
    }
    for (const phrase of [/Hustle/i, /PC\s+Bridge/i, /star[áééhý]|pôvodn/i, /nov[áéý]/i, /pravidl/i]) {
      assert.match(html, phrase);
    }
  });
}

test('authorized chat supplies environment-specific handbook facts as system context', async () => {
  const prompts = new Map();
  for (const spec of [portal, training]) {
    const message = 'Ako fungujú tvoje moduly?';
    const response = await fetchRoute(spec, '/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', origin: spec.base },
      body: JSON.stringify({ message }),
    }, access(spec), { CHAT_MODEL: '@cf/test/model', AI: {
      run: async (_model, { messages }) => {
        assert.equal(messages[0].role, 'system');
        prompts.set(spec, messages[0].content);
        assert.equal(messages.at(-1).content, message);
        return { response: 'Som Trinity.' };
      },
    } });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).actionReceipts, []);
  }
  const prod = prompts.get(portal);
  const stage = prompts.get(training);
  assert.notEqual(prod, stage);
  for (const { title, expected } of trainingCases) {
    assert.ok(prod.includes(title) && prod.includes(expected));
    assert.ok(stage.includes(title) && stage.includes(expected));
  }
  assert.match(prod, /Hustle/i);
  assert.match(prod, /PC\s+Bridge/i);
  assert.match(prod, /neprijíma platby|payments? (?:are|is) disabled/i);
  assert.match(prod, /nepoužíva staré Workery|no legacy Workers/i);
  assert.match(prod, /nevykonáva príkazy|no PC execution/i);
  assert.match(prod, /auru\.space/i);
  assert.doesNotMatch(prod, /auru\.dev/i);
  assert.match(stage, /auru\.dev\/trinity-rebuild/i);
  assert.match(prod, /star[áééhý]|pôvodn|legacy|old/i);
  assert.match(stage, /izol|isolat/i);
});

test('scripts, skills and dependencies are handbook entries, not callable actions', async () => {
  for (const spec of [portal, training]) {
    const overrides = { CHAT_MODEL: '@cf/test/model', AI: {
      run: () => { throw new Error('inference must not run for static topics'); },
    }, PC_BRIDGE_V3_SUMMARY: { readStatus: () => { throw new Error('bridge status must not be read'); } } };
    for (const id of ['scripts', 'skills', 'dependencies', 'status']) {
      const result = await fetchRoute(spec, '/api/chat', {
        method: 'POST', headers: { 'content-type': 'application/json', origin: spec.base },
        body: JSON.stringify({ message: '/architektura ' + id }),
      }, access(spec), overrides);
      assert.equal(result.status, 200);
      const body = await result.json();
      assert.equal(body.status, 'handbook-text');
      assert.match(body.text, /Statická dokumentácia/);
      assert.doesNotMatch(body.text, /Neznáma časť/);
      assert.deepEqual(body.actionReceipts, []);
    }
  }
});

test('production chat and handbook work while the optional PC summary service is unavailable', async () => {
  let bridgeReads = 0;
  let modelCalls = 0;
  const overrides = { PC_BRIDGE_V3_SUMMARY: { readStatus: async () => {
    bridgeReads += 1;
    throw new Error('device summary unavailable');
  } }, CHAT_MODEL: '@cf/test/model', AI: {
    run: async () => { modelCalls += 1; return { response: 'Cloudový chat odpovedá.' }; },
  } };
  assert.equal((await fetchRoute(portal, '/handbook', {}, access(portal), overrides)).status, 200);
  const post = (message) => fetchRoute(portal, '/api/chat', {
    method: 'POST', headers: { origin: portal.base, 'content-type': 'application/json' },
    body: JSON.stringify({ message }),
  }, access(portal), overrides);
  assert.equal((await (await post('/architektura bridge')).json()).status, 'handbook-text');
  assert.equal((await (await post('Odpovedáš?')).json()).text, 'Cloudový chat odpovedá.');
  assert.equal(modelCalls, 1);
  assert.equal(bridgeReads, 0);
  const state = await fetchRoute(portal, '/api/bridge/status', {}, access(portal), overrides);
  assert.equal(state.status, 200);
  assert.equal((await state.json()).status, 'unverified');
  assert.equal(bridgeReads, 1);
});

test('handbook questions use checked-in facts without invoking a model', async () => {
  for (const spec of [training, portal]) {
    for (const [message, expected] of [
      ['Ako funguje pamäť?', /troch posledných výmen/],
      ['Ako funguju tikety?', /not-executed/],
      ['Kde je dokumentácia?', /OPERATIONS.md/],
      ['Ako overiť nasadenie?', /check-trinity-cloud.sh/],
      ['Ako overiť výsledok?', /auditný záznam/],
    ]) {
      const response = await fetchRoute(spec, '/api/chat', {
        method: 'POST', headers: { 'content-type': 'application/json', origin: spec.base },
        body: JSON.stringify({ message }),
      }, access(spec));
      const body = await response.json();
      assert.equal(body.status, 'handbook-text');
      assert.equal(body.source.kind, 'static-handbook');
      assert.match(body.text, expected);
      assert.deepEqual(body.actionReceipts, []);
    }
  }
});

test('portal rejects model-generated completion claims including formatted text', async () => {
  for (const text of ['**Spustila** som skript.', 'I approved the ticket.', 'VERIFIED_SUCCESS', 'Nasa\u200bdila som zmenu.']) {
    const response = await fetchRoute(portal, '/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', origin: portal.base },
      body: JSON.stringify({ message: 'Please run the script.' }),
    }, access(portal), { CHAT_MODEL: '@cf/test/model', AI: { run: async () => ({ response: text }) } });
    assert.equal(response.status, 422);
    const body = await response.json();
    assert.equal(body.status, 'blocked-action-claim');
    assert.deepEqual(body.actionReceipts, []);
  }
});

test('authenticated chat routes local tools without inference or execution receipts', async () => {
  for (const [message, expected] of [['/vypocitaj 21 * 2', /42/], ['/skripty smoke', /smoke-rebuild/], ['/katalog', /Katalóg/]]) {
    const init = { method: 'POST', headers: { origin: portal.base, 'content-type': 'application/json' },
      body: JSON.stringify({ message }) };
    assert.equal((await fetchRoute(portal, '/api/chat', init, {})).status, 403);
    const body = await (await fetchRoute(portal, '/api/chat', init, access(portal))).json();
    assert.equal(body.status, 'tool-text');
    assert.match(body.text, expected);
    assert.deepEqual(body.actionReceipts, []);
  }
});
