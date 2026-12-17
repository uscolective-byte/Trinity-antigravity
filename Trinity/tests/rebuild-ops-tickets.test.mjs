import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createOpsTicket, decideOpsTicket, listOpsTickets } from '../src/rebuild-ops-tickets.mjs';

let runtime, db;
before(async () => {
  const local = createRequire(import.meta.url);
  const adjacent = createRequire(new URL('../../../sync-trinity/repo/Trinity/package.json', import.meta.url));
  let modulePath;
  try { modulePath = local.resolve('miniflare'); }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    modulePath = adjacent.resolve('miniflare');
  }
  const { Miniflare } = await import(modulePath);
  const name = 'ops-tickets-test';
  runtime = new Miniflare({
    host: '127.0.0.1', port: 0,
    workers: [{ config: {
      name, compatibilityDate: '2026-10-13',
      manifest: { mainModule: 'index.mjs', modulesRoot: fileURLToPath(new URL('../', import.meta.url)),
        modules: { 'index.mjs': { type: 'esm', contents: 'export default { fetch() { return new Response(null, {status: 404}); } };' } } },
      env: { TICKETS: { type: 'd1', id: crypto.randomUUID() } },
    }}],
  });
  db = await runtime.getD1Database('TICKETS', name);
  const sql = await readFile(new URL('../migrations-rebuild-ops/0001_tickets.sql', import.meta.url), 'utf8');
  await db.batch(sql.split(';').map((part) => part.trim()).filter(Boolean).map((part) => db.prepare(part)));
});
after(async () => { await runtime?.dispose(); });

test('an ops ticket is owner-scoped and binds an exact argument hash', async () => {
  const scope = 'verified-owner-scope-a';
  const other = 'verified-owner-scope-b';
  const ticket = await createOpsTicket(db, scope, '  Review this  ');
  assert.equal(ticket.status, 'pending');
  assert.equal(ticket.title, 'Review this');
  assert.equal(ticket.execution, 'not-executed');
  assert.deepEqual((await listOpsTickets(db, other)).tickets, []);
  const { approvalId, argsHash } = ticket;
  for (const [actor, hash] of [[other, argsHash], [scope, '0'.repeat(64)]]) {
    assert.equal((await decideOpsTicket(db, actor, { approvalId, argsHash: hash, decision: 'approved' })).status, 'not-found');
  }
  assert.equal((await listOpsTickets(db, scope)).tickets[0].status, 'pending');
});

test('racing writes commit one final decision, and same-decision retries do not execute', async () => {
  const scope = 'verified-concurrent-owner';
  const { approvalId, argsHash } = await createOpsTicket(db, scope, 'Review race');
  const decide = (decision) => decideOpsTicket(db, scope, { approvalId, argsHash, decision });
  const results = await Promise.all([decide('approved'), decide('rejected')]);
  const final = results.find((result) => ['approved', 'rejected'].includes(result.status));
  assert.ok(final);
  assert.equal(results.filter((result) => result.status === 'conflict').length, 1);
  assert.deepEqual(await decide(final.status), final);
  assert.equal((await listOpsTickets(db, scope)).tickets[0].status, final.status);
  for (const result of results) assert.equal(result.execution, 'not-executed');
});

test('validates input bounds and caps latest scoped tickets at fifty', async () => {
  const scope = 'verified-bounds-owner';
  for (const title of ['', ' '.repeat(4), 'x'.repeat(161), 'no\ncontrols']) {
    assert.equal((await createOpsTicket(db, scope, title)).status, 'invalid');
  }
  assert.equal((await createOpsTicket(db, 'x'.repeat(513), 'title')).status, 'invalid');
  const bound = await createOpsTicket(db, scope, 'x'.repeat(160));
  assert.equal(bound.status, 'pending');
  for (let i = 0; i < 50; i++) await createOpsTicket(db, scope, 'Review ' + i);
  const { status, tickets } = await listOpsTickets(db, scope);
  assert.equal(status, 'ok');
  assert.equal(tickets.length, 50);
  assert.ok(tickets.every(({ execution }) => execution === 'not-executed'));
});

test('memory isolates authenticated owners, environments and model context', async () => {
  const { default: worker } = await import('../src/index.rebuild.js');
  const owner = 'first@example.test', other = 'second@example.test';
  const calls = [];
  const send = async (message, email = owner, stage = true, memory = undefined) => {
    const base = stage ? 'https://auru.dev/trinity-rebuild' : 'https://auru.space';
    const env = {
      ACCESS_AUDIENCE: 'fixture', REBUILD_MODE: stage ? 'access-training' : 'access-portal',
      ...(stage ? { OPS_OWNER_EMAILS: owner + ',' + other } : { ACCESS_OWNER_EMAIL: owner, ACCESS_ADDITIONAL_OWNERS: other }),
      CHAT_MEMORY: memory, OPS_TICKETS: db, CHAT_MODEL: '@cf/test/model', AI: {
        run: async (_, { messages }) => { calls.push(messages); return { response: 'Sample response' }; },
      },
    };
    return worker.fetch(new Request(base + '/api/chat', {
      method: 'POST', headers: { origin: new URL(base).origin, 'content-type': 'application/json' },
      body: JSON.stringify({ message }),
    }), env, { access: { aud: 'fixture', getIdentity: async () => ({ email }) } });
  };
  assert.equal((await send('/memory save sample', owner, false)).status,403);
  assert.equal((await send('/memory save sample')).status, 503);
  const sql = await readFile(new URL('../migrations-rebuild-ops/0002_memory.sql', import.meta.url), 'utf8');
  await db.batch(sql.split(';').map(part => part.trim()).filter(Boolean).map(part => db.prepare(part)));
  assert.equal((await send('/memory save token=fixture')).status, 400);
  assert.equal((await send('/memory save sample', 'not-an-owner@example.test', true)).status, 403);
  const saved = await (await send('/memory save violet-4321')).json();
  assert.equal(saved.actionReceipts[0].operation, 'save');
  assert.match(await (await send('/memory read')).text(), /violet-4321/);
  assert.doesNotMatch(await (await send('/memory read', other)).text(), /violet-4321/);
  assert.doesNotMatch(await (await send('/memory read', owner, false)).text(), /violet-4321/);
  assert.equal(calls.length, 0);
  const production = await send('/memory save orange-4321', owner, false, db);
  assert.equal(production.status, 200);
  assert.match(await (await send('/memory read', owner, false, db)).text(), /orange-4321/);
  assert.doesNotMatch(await (await send('/memory read', other, false, db)).text(), /orange-4321/);
  assert.match(await (await send('/memory read')).text(), /violet-4321/);
  await send('Hello');
  await send('/memory ask What color?');
  assert.doesNotMatch(JSON.stringify(calls[0]), /violet-4321/);
  assert.doesNotMatch(calls[1][0].content, /violet-4321/);
  assert.match(calls[1].at(-1).content, /violet-4321/);
  const forgotten = await (await send('/memory forget')).json();
  assert.equal(forgotten.actionReceipts[0].operation, 'forget');
  assert.doesNotMatch(await (await send('/memory read')).text(), /violet-4321/);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM rebuild_memory_audit').first()).n, 3);
});
