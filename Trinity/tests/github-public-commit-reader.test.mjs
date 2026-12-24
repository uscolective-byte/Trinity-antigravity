import test from 'node:test';
import assert from 'node:assert/strict';
import { githubLatestTrinityCommit as read } from '../src/rebuild-mobile.mjs';

const sha = 'a'.repeat(40);
const repo = 'uscolective-byte/Trinity-antigravity';
const sample = { sha, commit: { committer: { date: '2026-12-19T23:11:12Z' },
  message: 'Fix the gateway\n\nFixture details' }, html_url: 'https://example.test/ignore-me' };

test('reads only the canonical public main branch, without credentials or writes', async () => {
  let calls = 0;
  const response = await read(async (url, init) => {
    calls++;
    assert.equal(url, 'https://api.github.com/repos/' + repo + '/commits?sha=main&per_page=1');
    assert.equal(init.method, 'GET');
    assert.equal(init.redirect, 'manual');
    assert.equal(new Headers(init.headers).has('authorization'), false);
    return Response.json([sample]);
  });
  assert.equal(calls, 1);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    repository: repo, branch: 'main', sha, title: 'Fix the gateway',
    committedAt: '2026-12-19T23:11:12.000Z',
    url: 'https://github.com/' + repo + '/commit/' + sha,
    source: 'github-public-api', actionReceipts: [],
  });
});

test('rejects an empty or malformed reply and never follows a redirect', async () => {
  for (const payload of [[], [sample, sample], [{ ...sample, sha: 'not-a-commit' }], {}, ['x'.repeat(70000)]]) {
    const response = await read(async () => Response.json(payload));
    assert.deepEqual(await response.json(), { error: 'github-unavailable' });
    assert.equal(response.status, 502);
  }
  let calls = 0;
  const redirect = await read(async () => {
    calls++;
    return Response.redirect('https://example.test/untrusted', 302);
  });
  assert.equal(redirect.status, 502);
  assert.equal(calls, 1);
});

test('distinguishes rate limiting, a missing repo or branch, and a timeout', async () => {
  const fixtures = [
    [async () => new Response(null, { status: 403, headers: { 'x-ratelimit-remaining': '0' } }), 429, 'github-rate-limited'],
    [async () => new Response(null, { status: 404 }), 404, 'github-not-found'],
    [async () => new Promise(() => {}), 504, 'github-unavailable'],
  ];
  for (const [fetcher, status, error] of fixtures) {
    const response = await read(fetcher, 12);
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { error });
  }
});

test('owner Workspace uses GitHub for a plain Slovak question, not the model', async t => {
  const { serveProductionWorkspace } = await import('../src/main-core-routing.mjs');
  const { default: portal } = await import('../src/index.rebuild.js');
  const origin = 'https://auru.space';
  const env = {
    TRINITY_UNIFIED_CORE: 'true', ACCESS_AUDIENCE: 'fixture-aud', ACCESS_OWNER_EMAIL: 'owner@example.test',
    AI: { run() { assert.fail('known GitHub question must not invoke inference'); } },
  };
  const ctx = { access: { aud: 'fixture-aud', getIdentity: async () => ({ email: 'owner@example.test' }) } };
  const chat = () => new Request(origin + '/api/workspace/chat', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Čo sa naposledy zmenilo v Trinity?' }),
  });
  let calls = 0;
  let error = false;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return error ? new Response(null, { status: 429 }) : Response.json([sample]);
  });
  assert.equal((await serveProductionWorkspace(chat(), env, {}, portal)).status, 403);
  assert.equal(calls, 0);
  const response = await serveProductionWorkspace(chat(), env, ctx, portal);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-trinity-chat-runtime'), 'main-worker');
  assert.equal(calls, 1);
  assert.match(payload.text, /Fix the gateway/);
  assert.equal(payload.source.sha, sha);
  assert.deepEqual(payload.actionReceipts, []);
  error = true;
  const blocked = await (await serveProductionWorkspace(chat(), env, ctx, portal)).json();
  assert.match(blocked.text, /neviem potvrdiť/);
  assert.equal(blocked.source.state, 'unavailable');
  assert.equal(blocked.source.sha, undefined);
});
