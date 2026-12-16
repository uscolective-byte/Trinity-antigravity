import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';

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
