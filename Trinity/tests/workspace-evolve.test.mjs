import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import portal from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import { createOpsTicket, decideOpsTicket } from '../src/rebuild-ops-tickets.mjs';

const owner = 'primary@example.invalid', secondary = 'secondary@example.invalid';
const env = { TRINITY_UNIFIED_CORE:'true', ACCESS_AUDIENCE:'fixture-aud',
  ACCESS_OWNER_EMAIL:owner, ACCESS_ADDITIONAL_OWNERS:secondary };
const ctx = email => email ? {access:{aud:'fixture-aud',getIdentity:async()=>({email})}} : {};
const request = (path, method = 'GET', headers = {}) =>
  new Request('https://auru.space' + path, { method, headers });
const entry = (path, email, overrides = {}, method = 'GET', headers = {}) =>
  serveProductionWorkspace(request(path,method,headers), {...env,...overrides}, ctx(email), portal);

function ledger(t) {
  const local = new DatabaseSync(':memory:');
  t.after(() => local.close());
  local.exec(readFileSync(new URL('../migrations-rebuild-ops/0001_tickets.sql', import.meta.url), 'utf8'));
  let reads = 0, writes = 0;
  const db = {prepare(sql) {return {bind(...args) {
    const query = local.prepare(sql);
    return {
      async first() {writes++;return query.get(...args);},
      async all() {reads++;return {results:query.all(...args)};},
    };
  }};}};
  return {db, reads:()=>reads, writes:()=>writes};
}

test('primary owner receives accessible Evolve tab; additional owner and local/training do not', async()=>{
  const text = await (await entry('/workspace',owner)).text();
  const tabs = [...text.matchAll(/data-workspace-tab="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(tabs,['chat','start','anderson','profile','settings','evolve']);
  assert.match(text,/aria-controls="workspace-evolve"/);
  assert.match(text,/id="workspace-evolve" role="tabpanel" aria-labelledby="workspace-tab-evolve"/);
  assert.match(text,/href="\/academy\/evolve"/);
  assert.match(text,/class="switch-tabs evolve-enabled"/);
  const secondaryPage = await entry('/workspace',secondary);
  assert.equal(secondaryPage.status,200);
  assert.doesNotMatch(await secondaryPage.text(),/data-workspace-tab="evolve"|href="\/academy\/evolve"/);
  const localPage = await portal.fetch(new Request('http://localhost/'), {REBUILD_MODE:'local-training'});
  assert.doesNotMatch(await localPage.text(),/data-workspace-tab="evolve"/);
  const training = await portal.fetch(new Request('https://auru.dev/trinity-rebuild/'),
    {...env,REBUILD_MODE:'access-training'},ctx(owner));
  assert.doesNotMatch(await training.text(),/data-workspace-tab="evolve"/);
});

test('owner-only route reads actual SQLite-backed review records, scoped and escaped',async t=>{
  const l = ledger(t);
  const scope = 'access-portal:'+owner;
  const approved = await createOpsTicket(l.db,scope,'Owner approved <script>sample</script>');
  await decideOpsTicket(l.db,scope,{approvalId:approved.approvalId,argsHash:approved.argsHash,decision:'approved'});
  await createOpsTicket(l.db,scope,'Owner pending');
  await createOpsTicket(l.db,'access-portal:'+secondary,'Other account private');
  await createOpsTicket(l.db,'access-training:'+owner,'Training private');
  const writes = l.writes();
  const response = await entry('/academy/evolve',owner,{OPS_TICKETS:l.db});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.match(response.headers.get('content-security-policy'),/form-action 'none'/);
  const html = await response.text();
  assert.match(html,/Ledger read verified for this request/);
  assert.match(html,/Owner approved &lt;script&gt;sample&lt;\/script&gt;/);
  assert.match(html,/Review approved\. Execution: not verified/);
  assert.match(html,/Owner pending/);
  assert.match(html,/Pending review\. Execution: not verified/);
  assert.doesNotMatch(html,/<script>|Other account private|Training private/);
  assert.match(html,/Practical Coding School \(planned\)/);
  assert.match(html,/Slack team work and completion are not verified/);
  assert.equal(l.reads(),1);
  assert.equal(l.writes(),writes);
});

test('route rejects spoofed owner, additional owner and write methods before storage access', async()=>{
  const db = {prepare(){assert.fail('Unauthorized request accessed storage');}};
  const overrides = {OPS_TICKETS:db};
  assert.equal((await entry('/academy/evolve',undefined,overrides,'GET',{'cf-access-authenticated-user-email':owner})).status,403);
  assert.equal((await entry('/academy/evolve','unknown@example.invalid',overrides)).status,403);
  assert.equal((await entry('/academy/evolve',secondary,overrides,'GET',{'cf-access-authenticated-user-email':owner})).status,404);
  assert.equal((await entry('/academy/evolve',owner,overrides,'POST')).status,405);
  const local = await portal.fetch(new Request('http://localhost/academy/evolve'),
    {REBUILD_MODE:'local-training',OPS_TICKETS:db},ctx(owner));
  assert.equal(local.status,404);
  const stage = await portal.fetch(new Request('https://auru.dev/trinity-rebuild/academy/evolve'),
    {...env,REBUILD_MODE:'access-training',OPS_TICKETS:db},ctx(owner));
  assert.equal(stage.status,404);
});

test('unavailable storage is not reported as empty; verified empty distinguished', async t=>{
  for (const db of [undefined,{prepare(){throw Error('offline');}}]) {
    const html = await (await entry('/academy/evolve',owner,{OPS_TICKETS:db})).text();
    assert.match(html,/Ledger unavailable. Task progress cannot be verified/);
    assert.doesNotMatch(html,/No review records found/);
  }
  const l = ledger(t);
  const html = await (await entry('/academy/evolve',owner,{OPS_TICKETS:l.db})).text();
  assert.match(html,/Ledger read verified/);
  assert.match(html,/No review records found for this owner/);
});
