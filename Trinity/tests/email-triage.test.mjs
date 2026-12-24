import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { triageEmail } from '../src/email-triage.mjs';
import { connectGmailReadOnly, pollMailbox } from '../src/email-watch.mjs';
import worker, { emailStore, syncEmail } from '../src/email-triage-worker.mjs';

const db = () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations-email-triage/0001_email_triage.sql', import.meta.url), 'utf8'));
  return { prepare(sql) {
    return { bind(...args) {
      const statement = sqlite.prepare(sql);
      return {
        first: async () => statement.get(...args),
        all: async () => ({ results: statement.all(...args) }),
        run: async () => ({ meta: statement.run(...args) })
      };
    } };
  } };
};
const scope = 'https://www.googleapis.com/auth/gmail.readonly';
const cfg = { clientId: 'test-client', clientSecret: 'test-secret', refreshToken: 'test-refresh', mailbox: 'test@example.invalid' };
const env = () => ({ EMAIL_TRIAGE_ENABLED: 'true', EMAIL_TRIAGE_ACCOUNT: 'pilot',
  EMAIL_TRIAGE_GMAIL_CLIENT_ID: cfg.clientId, EMAIL_TRIAGE_GMAIL_CLIENT_SECRET: cfg.clientSecret,
  EMAIL_TRIAGE_GMAIL_REFRESH_TOKEN: cfg.refreshToken, EMAIL_TRIAGE_GMAIL_MAILBOX: cfg.mailbox,
  EMAIL_TRIAGE_DB: db()
});
const msg = (ids, cursor, nextPageToken) => ({ historyId: cursor, nextPageToken,
  history: [{ messagesAdded: ids.map(id => ({ message: { id } })) }] });
const req = (path, method = 'GET') => new Request('https://internal.invalid' + path, { method });

test('classifies eight categories without re-emitting private fields', () => {
  for (const [subject, expected] of [['Security alert', 'bezpecnost'], ['Docusign', 'zmluva-kontrola'],
    ['Intrum', 'dlh-ponuka'], ['Refund', 'refund'], ['Subscription', 'predplatne-platba'],
    ['HR notice', 'praca-hr'], ['Objednávka', 'obchod-lead'], ['Ahoj', 'bezne']]) {
    const result = triageEmail({ subject, from: 'private@example.invalid',
      snippet: 'Click https://evil.invalid now; 444333; SK00000000' });
    assert.equal(result.category, expected);
    assert.doesNotMatch(JSON.stringify(result), /private@|evil\.invalid|444333|SK0000/);
    if (expected === 'bezpecnost') assert.equal(result.draft, null);
  }
});
test('disabled mode makes no network calls or reports', async () => {
  const preview = { ...env(), EMAIL_TRIAGE_ENABLED: 'false' };
  const result = await syncEmail(preview, () => assert.fail('network called'));
  assert.equal(result.status, 'disabled');
  assert.equal((await worker.fetch(req('/internal/email-triage/reports'), preview)).status, 404);
});
test('OAuth rejects broader grants, missing scope and a mismatched Gmail profile', async () => {
  for (const bad of ['', scope + ' https://www.googleapis.com/auth/gmail.send']) {
    await assert.rejects(() => connectGmailReadOnly(cfg, async () =>
      Response.json({ access_token: 'fixture', scope: bad })), /gmail_readonly_scope_required/);
  }
  await assert.rejects(() => connectGmailReadOnly(cfg, async url => url.includes('/token')
    ? Response.json({ access_token: 'fixture', scope })
    : Response.json({ emailAddress: 'other@example.invalid', historyId: '50' })), /gmail_mailbox_mismatch/);
});
test('runs the actual Worker cron flow against Gmail fixtures and SQLite; no email write paths', async () => {
  const settings = env();
  const calls = [];
  let runs = 0;
  let completed;
  // Verify scheduled callback and the same function it invokes. No network use in tests.
  worker.scheduled(null, { ...settings, EMAIL_TRIAGE_ENABLED: 'false' }, {
    waitUntil(promise) { completed = promise; }
  });
  assert.equal((await completed).status, 'disabled');

  const provider = async (value, init) => {
    const u = new URL(value);
    calls.push([init.method, u.host, u.pathname, u.search]);
    assert.equal(init.redirect, 'error');
    if (u.pathname === '/token') {
      assert.equal(init.method, 'POST');
      return Response.json({ access_token: 'fixture', scope });
    }
    assert.equal(init.method, 'GET');
    assert.equal(u.host, 'gmail.googleapis.com');
    if (u.pathname.endsWith('/profile')) return Response.json({ emailAddress: cfg.mailbox, historyId: '50' });
    if (u.pathname.endsWith('/history')) {
      assert.equal(u.searchParams.get('historyTypes'), 'messageAdded');
      assert.equal(u.searchParams.get('labelId'), 'INBOX');
      const start = u.searchParams.get('startHistoryId');
      if (start === '55') return Response.json(msg(['a'], '55'));
      assert.equal(start, '50');
      return Response.json(u.searchParams.has('pageToken') ? msg(['a','b','gone'], '55') : msg(['a'], '55', 'p2'));
    }
    if (u.pathname.endsWith('/messages/gone')) return new Response(null, { status: 404 });
    assert.match(u.pathname, /\/messages\/[ab]$/);
    runs++;
    const id = u.pathname.split('/').at(-1);
    assert.equal(u.searchParams.get('fields'), 'id,labelIds,snippet,payload(headers)');
    return Response.json({ id, labelIds: ['INBOX'], snippet: 'secret-only fixture',
      payload: { headers: [{ name: 'Subject', value: id === 'a' ? 'Refund' : 'Security alert' }] } });
  };
  assert.deepEqual(await syncEmail(settings, provider), { status: 'initialized_from_now', reviewed: 0 });
  assert.equal(calls.length, 2);
  assert.deepEqual(await syncEmail(settings, provider), { status: 'synced', reviewed: 2 });
  assert.deepEqual(await syncEmail(settings, provider), { status: 'synced', reviewed: 0 });
  assert.equal(runs, 2);
  const api = await worker.fetch(req('/internal/email-triage/reports'), settings);
  assert.equal(api.headers.get('cache-control'), 'no-store');
  const output = await api.json();
  assert.deepEqual(output.items.map(x => x.category), ['bezpecnost', 'refund']);
  assert.doesNotMatch(JSON.stringify(output), /secret-only|example\.invalid/);
  assert.equal((await worker.fetch(req('/internal/email-triage/reports', 'POST'), settings)).status, 404);
  assert.equal((await worker.fetch(req('/send'), settings)).status, 404);
  assert.deepEqual((await (await worker.fetch(req('/internal/email-triage/reports'),
    { ...settings, EMAIL_TRIAGE_ACCOUNT: 'other' })).json()).items, []);
});
test('partial errors, expired cursor and batch limits never advance the saved watermark', async () => {
  const store = emailStore(db());
  await store.advance('pilot', null, '20');
  const gmail = { history: async () => msg(['a', 'b'], '21'), message: async id => {
    if (id === 'b') throw new Error('gmail_message:429');
    return { subject: 'Refund' };
  } };
  await assert.rejects(() => pollMailbox({ account: 'pilot', gmail, store }), /gmail_message:429/);
  assert.equal(await store.cursor('pilot'), '20');
  assert.equal(await store.has('pilot', 'a'), true);
  await assert.rejects(() => pollMailbox({ account: 'pilot', gmail, store, maxMessages: 1 }), /message_limit/);
  await assert.rejects(() => pollMailbox({ account: 'pilot', store, gmail: { history() {
    throw new Error('gmail_history_expired');
  } } }), /gmail_history_expired/);
  assert.equal(await store.cursor('pilot'), '20');
  assert.equal(await store.advance('pilot', '19', '22'), false);
  assert.equal(await store.cursor('pilot'), '20');
  const retry = await pollMailbox({ account: 'pilot', store, gmail: { ...gmail, message(id) {
    assert.equal(id, 'b');
    return { subject: 'Refund' };
  } } });
  assert.equal(retry.reviewed, 1);
  assert.equal(await store.cursor('pilot'), '21');
});
test('Gmail history 404 stays a manual recovery condition', async () => {
  const gmail = await connectGmailReadOnly(cfg, async url => url.includes('/token')
    ? Response.json({ access_token: 'fixture', scope }) : url.includes('/profile')
      ? Response.json({ emailAddress: cfg.mailbox, historyId: '50' }) : new Response(null, { status: 404 }));
  await assert.rejects(() => gmail.history('1'), /gmail_history_expired/);
});
test('private report page escapes markup, carries no credentials to the service and has no actions', async () => {
  const { serveEmailTriageOwnerPage } = await import('../src/email-triage-owner.mjs');
  assert.equal((await serveEmailTriageOwnerPage({})).status, 503);
  const response = await serveEmailTriageOwnerPage({ EMAIL_TRIAGE_REPORTS: {
    async fetch(request) {
      assert.equal(new URL(request.url).pathname, '/internal/email-triage/reports');
      assert.equal(request.headers.get('authorization'), null);
      assert.equal(request.headers.get('cookie'), null);
      return Response.json({ items: [{ priority: 'today', category: '<img src=x>', report: '<script>bad</script>',
        draft: 'skúška & návrh' }] });
    }
  } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /private.*no-store/);
  const body = await response.text();
  assert.match(body, /&lt;script&gt;bad/);
  assert.match(body, /skúška &amp; návrh/);
  assert.doesNotMatch(body, /<script|<form|<button/);
});
