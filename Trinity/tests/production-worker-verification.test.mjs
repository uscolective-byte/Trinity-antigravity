import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyProductionWorkers } from '../scripts/verify-production-workers.mjs';

const expectedSha = 'a'.repeat(40);
const accountId = 'c'.repeat(32);
const token = 'synthetic-only-token';
const deployment = '11111111-2222-3333-4444-555555555555';
const version = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const good = { id: deployment, versions: [{ version_id: version, percentage: 100 }] };
function fixture(change = {}) {
  const calls = [];
  return { calls, fetchImpl: async (target, options) => {
    const url = new URL(target);
    assert.equal(url.origin, 'https://api.cloudflare.com');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    calls.push(url.pathname);
    if (change.error && url.pathname.includes('/trinity-hustle/')) {
      return new Response('body containing ' + token, { status: 403 });
    }
    if (url.pathname.endsWith('/deployments')) {
      return Response.json({ success: true, result: { deployments: [change.deploy ?? good, good] } });
    }
    const tag = url.pathname.includes('/trinity-hustle-scout/') ? (change.tag ?? expectedSha) : expectedSha;
    return Response.json({ success: true, result: { id: change.id ?? version, annotations: { 'workers/tag': tag } } });
  } };
}

test('proves the exact active SHA on core, Hustle and Scout by read-only requests', async () => {
  const { calls, fetchImpl } = fixture();
  const result = await verifyProductionWorkers({ accountId, token, expectedSha, fetchImpl });
  assert.deepEqual(result.map(r => r.worker), ['trinity', 'trinity-hustle', 'trinity-hustle-scout']);
  assert.ok(result.every(r => r.commit_sha === expectedSha && r.traffic_percent === 100 && r.version_id === version));
  assert.equal(calls.length, 6);
});
test('fails closed if a newer deployment splits traffic, even when an older one matches', async () => {
  const { fetchImpl } = fixture({ deploy: { ...good, versions: [{ version_id: version, percentage: 50 }, { version_id: version, percentage: 50 }] } });
  await assert.rejects(verifyProductionWorkers({ accountId, token, expectedSha, fetchImpl }), /100%/);
});
test('rejects a stale Scout or mismatched version identity', async () => {
  for (const change of [{ tag: 'b'.repeat(40) }, { id: deployment }]) {
    const { fetchImpl } = fixture(change);
    await assert.rejects(verifyProductionWorkers({ accountId, token, expectedSha, fetchImpl }), /does not match/);
  }
});
test('does not expose Cloudflare response bodies or credentials in failures', async () => {
  const { fetchImpl } = fixture({ error: true });
  await assert.rejects(verifyProductionWorkers({ accountId, token, expectedSha, fetchImpl }),
    error => /HTTP 403/.test(error.message) && !error.message.includes(token));
});
test('rejects a shortened commit before making a request', async () => {
  const { calls, fetchImpl } = fixture();
  await assert.rejects(verifyProductionWorkers({ accountId, token, expectedSha: 'abc1234', fetchImpl }), /exact commit SHA/);
  assert.equal(calls.length, 0);
});

test('the release receipt is created only after readiness and proof of all active Workers', () => {
  const script = readFileSync(new URL('../../.github/workflows/self-deploy.yml', import.meta.url), 'utf8');
  const readiness = script.indexOf('Verify production readiness');
  const proof = script.indexOf('Verify the approved SHA on all production Workers');
  const receipt = script.indexOf('Emit verified DEPLOYMENT_RECEIPT.json artifact');
  assert.ok(readiness >= 0 && proof > readiness && receipt > proof);
  const gate = script.slice(proof, receipt);
  assert.match(gate, /verify-production-workers[.]mjs/);
  assert.doesNotMatch(gate, /continue-on-error/);
  assert.match(script.slice(receipt), /verified_active_workers/);
});
