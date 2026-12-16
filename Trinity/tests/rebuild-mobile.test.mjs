import test from 'node:test';
import assert from 'node:assert/strict';
import { handleMobile } from '../src/rebuild-mobile.mjs';

const origin = 'https://auru.dev';
const prefix = '/trinity-rebuild';
const call = (path, options, method = 'GET') => {
  const request = new Request(origin + prefix + path, { method, headers: { authorization: 'private-test-session' } });
  return handleMobile(request, new URL(request.url), prefix, options);
};

test('mobile pilot shell, scoped manifest and honest connector status', async () => {
  const landing = await call('/mobile/');
  assert.equal(landing.status, 200);
  assert.match(landing.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const html = await landing.text();
  assert.ok(html.includes('href="/trinity-rebuild/"'));
  assert.match(html, /Súkromný pilot/);
  assert.match(html, /WhatsApp.*nepripojené/);
  const manifest = await (await call('/mobile/manifest.webmanifest')).json();
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, '/trinity-rebuild/mobile/');
  assert.equal(manifest.start_url, manifest.scope);
  for (const asset of ['app.js', 'style.css', 'icon.svg']) {
    assert.equal((await call('/mobile/' + asset)).headers.get('cache-control'), 'no-store');
  }
  assert.equal(call('/bridge-status'), null);
  assert.equal((await call('/mobile/api/github', {}, 'POST')).status, 405);
});

test('GitHub lookup fetches fixed public destination, forwards no session and projects safe fields', async () => {
  const result = await call('/mobile/api/github?repo=nodejs%2Fnode', { fetcher: async (target, opts) => {
    assert.equal(target, 'https://api.github.com/repos/nodejs/node');
    assert.equal(opts.redirect, 'manual');
    assert.equal(new Headers(opts.headers).has('authorization'), false);
    return Response.json({ full_name: 'nodejs/node', private: false, stargazers_count: 7, archived: false,
      default_branch: 'main', html_url: 'https://example.test', owner: { email: 'should-not-leak@example.test' } });
  } });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await result.json(), { name: 'nodejs/node', stars: 7, archived: false, defaultBranch: 'main' });
});

test('invalid input, redirected or private repos, limited responses and timeout fail closed', async () => {
  let redirects = 0;
  const redirect = await call('/mobile/api/github?repo=owner/repo', { fetcher: async (_, opts) => {
    redirects += 1;
    assert.equal(opts.redirect, 'manual');
    return new Response(null, { status: 301, headers: { location: 'https://example.test/never-follow' } });
  } });
  assert.equal(redirect.status, 502);
  assert.equal(redirects, 1);
  assert.doesNotMatch(await redirect.text(), /example.test/);

  const different = await call('/mobile/api/github?repo=owner/repo', { fetcher: async () => Response.json({
    private: false, full_name: 'different/repo', stargazers_count: 1,
  }) });
  assert.equal(different.status, 502);
  for (const repo of ['https://evil.test/repo', 'owner/..', 'owner/repo/extra', 'owner/repo?x=1', 'owner/a\\b']) {
    const result = await call('/mobile/api/github?repo=' + encodeURIComponent(repo), {
      fetcher: async () => assert.fail('invalid input reached fetch'),
    });
    assert.equal(result.status, 400);
  }
  assert.equal((await call('/mobile/api/github?repo=a/a&repo=b/b')).status, 400);
  const privateRepo = await call('/mobile/api/github?repo=owner/repo', { fetcher: async () => Response.json({
    private: true, full_name: 'owner/repo', stargazers_count: 1,
  }) });
  assert.equal(privateRepo.status, 502);
  const rate = await call('/mobile/api/github?repo=owner/repo', { fetcher: async () =>
    new Response('private details', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }),
  });
  assert.deepEqual(await rate.json(), { error: 'github-rate-limited' });
  assert.equal(rate.status, 429);
  const large = await call('/mobile/api/github?repo=owner/repo', { fetcher: async () =>
    new Response('X'.repeat(65_537)),
  });
  assert.equal(large.status, 502);
  let signal;
  const timed = await call('/mobile/api/github?repo=owner/repo', {
    timeoutMs: 20, fetcher: async (_, opts) => { signal = opts.signal; return new Promise(() => {}); },
  });
  assert.equal(timed.status, 504);
  assert.equal(signal.aborted, true);
});

test('mobile pilot and connector inherit training authentication, not production access', async () => {
  const { default: worker } = await import('../src/index.rebuild.js');
  const config = { REBUILD_MODE: 'access-training', ACCESS_AUDIENCE: 'training-fixture' };
  const training = 'https://auru.dev/trinity-rebuild/mobile/';
  for (const suffix of ['', 'manifest.webmanifest', 'api/github?repo=nodejs/node']) {
    assert.equal((await worker.fetch(new Request(training + suffix), config)).status, 403);
  }
  const ctx = { access: { aud: 'training-fixture', getIdentity: async () => ({ email: 'pilot@example.test' }) } };
  const shell = await worker.fetch(new Request(training), config, ctx);
  assert.equal(shell.status, 200);
  assert.match(await shell.text(), /Návrh ponuky Hustle/);
  const manifest = await worker.fetch(new Request(training + 'manifest.webmanifest'), config, ctx);
  const icons = (await manifest.json()).icons;
  assert.deepEqual(icons.map(x => x.sizes), ['192x192', '512x512']);
  for (const [i, size] of [192, 512].entries()) {
    const iconReply = await worker.fetch(new Request('https://auru.dev' + icons[i].src), config, ctx);
    assert.equal(iconReply.headers.get('content-type'), 'image/png');
    const bytes = new DataView(await iconReply.arrayBuffer());
    assert.equal(bytes.getUint32(16), size);
    assert.equal(bytes.getUint32(20), size);
  }
  const prod = { REBUILD_MODE: 'access-portal', ACCESS_AUDIENCE: 'portal-fixture', ACCESS_OWNER_EMAIL: 'owner@example.test' };
  const owner = { access: { aud: 'portal-fixture', getIdentity: async () => ({ email: 'owner@example.test' }) } };
  assert.equal((await worker.fetch(new Request('https://auru.space/mobile/'), prod, owner)).status, 404);
});
