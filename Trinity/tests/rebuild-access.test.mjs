import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyRebuildAccess } from '../src/rebuild-access.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const attacker = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const env = { ACCESS_AUDIENCE: 'fixture-aud', ACCESS_ISSUER: 'https://owner-team.cloudflareaccess.com' };
const claims = { iss: env.ACCESS_ISSUER, aud: [env.ACCESS_AUDIENCE], exp: Math.floor(Date.now() / 1000) + 60 };
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'trusted', alg: 'RS256', use: 'sig' };
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function jwt(payload = claims, key = privateKey, header = { alg: 'RS256', kid: 'trusted' }) {
  const data = b64(header) + '.' + b64(payload);
  return data + '.' + sign('sha256', Buffer.from(data), key).toString('base64url');
}
const req = (token) => new Request('https://auru.dev/trinity-rebuild/', {
  headers: token ? { 'cf-access-jwt-assertion': token } : {},
});
const keyset = async (url, opts) => {
  assert.equal(url, env.ACCESS_ISSUER + '/cdn-cgi/access/certs');
  assert.equal(opts.redirect, 'manual');
  return Response.json({ keys: [jwk] });
};
test('auth route accepts a correctly signed Access assertion when runtime context is missing', async () => {
  assert.equal(await verifyRebuildAccess(req(jwt()), env, undefined, keyset), true);
});
test('unsigned, forged, expired, wrong-audience and wrong-team assertions are refused', async () => {
  for (const token of ['forged', jwt(claims, attacker), jwt({ ...claims, exp: 1 }),
    jwt({ ...claims, nbf: claims.exp }), jwt({ ...claims, aud: ['other'] }),
    jwt({ ...claims, iss: 'https://another.cloudflareaccess.com' }),
    jwt(claims, privateKey, { alg: 'HS256', kid: 'trusted' })]) {
    assert.equal(await verifyRebuildAccess(req(token), env, undefined, keyset), false);
  }
});
test('missing configuration, untrusted key host, and key fetch failure fail closed', async () => {
  assert.equal(await verifyRebuildAccess(req(jwt()), { ...env, ACCESS_ISSUER: 'https://example.com' }, undefined, keyset), false);
  assert.equal(await verifyRebuildAccess(req(jwt()), env, undefined, async () => { throw Error('offline'); }), false);
  assert.equal(await verifyRebuildAccess(req(), env, undefined, keyset), false);
});

test('browser app cookies verify only if signed for this exact application', async () => {
  const make = (cookie, header) => new Request('https://auru.dev/trinity-rebuild/', {
    headers: { cookie, ...(header ? { 'cf-access-jwt-assertion':header } : {}) },
  });
  const signed = jwt();
  assert.equal(await verifyRebuildAccess(make('test=1; CF_Authorization=' + signed), env, undefined, keyset), true);
  assert.equal(await verifyRebuildAccess(make('CF_Authorization=forged'), env, undefined, keyset), false);
  assert.equal(await verifyRebuildAccess(make('CF_Authorization=' + signed + '; CF_Authorization=' + signed), env, undefined, keyset), false);
  assert.equal(await verifyRebuildAccess(make('CF_Authorization=' + signed, 'invalid-header'), env, undefined, keyset), false);
});

test('fresh pinned keys cover a transport failure but not a live key removal', async () => {
  const now = Math.floor(Date.now() / 1000);
  const withFallback = { ...env, ACCESS_JWKS_FALLBACK: JSON.stringify({ keys: [jwk] }), ACCESS_JWKS_VALID_UNTIL: String(now + 600) };
  const failed = async () => { throw Error('unreachable'); };
  assert.equal(await verifyRebuildAccess(req(jwt()), withFallback, undefined, failed), true);
  assert.equal(await verifyRebuildAccess(req(jwt(claims, attacker)), withFallback, undefined, failed), false);
  assert.equal(await verifyRebuildAccess(req(jwt()), { ...withFallback, ACCESS_JWKS_VALID_UNTIL: String(now - 1) }, undefined, failed), false);
  assert.equal(await verifyRebuildAccess(req(jwt()), withFallback, undefined, async () => Response.json({ keys: [] })), false);
});

test('owner-only mode checks identity in signed claims and runtime context', async () => {
  const owner = 'owner@example.test';
  const restricted = {...env, ACCESS_OWNER_EMAIL: owner};
  assert.equal(await verifyRebuildAccess(req(jwt({...claims,email:owner})),restricted,undefined,keyset),true);
  assert.equal(await verifyRebuildAccess(req(jwt({...claims,email:'other@example.test'})),restricted,undefined,keyset),false);
  assert.equal(await verifyRebuildAccess(req(jwt()),restricted,undefined,keyset),false);
  assert.equal(await verifyRebuildAccess(req(),restricted,{access:{aud:env.ACCESS_AUDIENCE}},keyset),false);
  assert.equal(await verifyRebuildAccess(req(),restricted,{
    access:{aud:env.ACCESS_AUDIENCE,getIdentity:async()=>({email:owner})},
  },keyset),true);
});

test('successful verification identifies only its real source without reporting rejected tokens', async () => {
  const sources = [];
  const report = (source) => sources.push(source);
  const withFallback = { ...env, ACCESS_JWKS_FALLBACK: JSON.stringify({ keys: [jwk] }),
    ACCESS_JWKS_VALID_UNTIL: String(Math.floor(Date.now()/1000) + 600) };
  assert.equal(await verifyRebuildAccess(req(jwt()), withFallback, undefined, keyset, report), true);
  assert.equal(await verifyRebuildAccess(req(jwt()), withFallback, undefined,
    async () => { throw TypeError('network'); }, report), true);
  assert.equal(await verifyRebuildAccess(req(jwt()), withFallback, undefined,
    async () => Response.json({keys:[]}), report), false);
  assert.equal(await verifyRebuildAccess(req(jwt(claims,attacker)), withFallback, undefined, keyset, report), false);
  assert.equal(await verifyRebuildAccess(req(),env,{access:{aud:env.ACCESS_AUDIENCE}},keyset,report),true);
  assert.deepEqual(sources, ['live','fallback','edge']);
});

test('default JWKS cache reuses validated data briefly without keeping a removed key', async (t) => {
  const started = Date.now();
  const clock = t.mock.method(Date, 'now', () => started);
  let liveKeys = [jwk], calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls++;
    assert.equal(url, env.ACCESS_ISSUER + '/cdn-cgi/access/certs');
    assert.equal(opts.redirect, 'manual');
    return Response.json({ keys: liveKeys });
  });
  const challenge = req(jwt({ ...claims, exp: Math.floor(started / 1000) + 600 }));
  assert.equal(await verifyRebuildAccess(challenge, env), true);
  assert.equal(await verifyRebuildAccess(challenge, env), true);
  assert.equal(calls, 1);
  liveKeys = [];
  clock.mock.mockImplementation(() => started + 30_001);
  assert.equal(await verifyRebuildAccess(challenge, env), false);
  assert.equal(calls, 2);
});
