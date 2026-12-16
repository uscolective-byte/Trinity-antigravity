import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { Miniflare } from 'miniflare';
import { confirmOfferApproval, prepareOfferApproval } from '../../../Trinity/src/rebuild-hustle-approval.mjs';

let runtime, db;
const now = 1_798_000_000_000;
const owner = 'verified-owner-test-id';
const input = { to: 'recipient@example.test', subject: 'Návrh miniwebu', body: 'Rozsah pôjde podľa dohody.\nBez cien.' };

before(async () => {
  runtime = new Miniflare({
    host: '127.0.0.1', port: 0,
    workers: [{ config: {
      name: 'hustle-approval-d1-test', compatibilityDate: '2026-12-14',
      manifest: {
        mainModule: 'index.mjs', modulesRoot: fileURLToPath(new URL('../', import.meta.url)),
        modules: { 'index.mjs': { type: 'esm', contents: 'export default { fetch() { return new Response(null, {status: 404}) } }' } },
      },
      env: { DRAFTS: { type: 'd1', id: 'hustle-approval-test-' + crypto.randomUUID() } },
    }}],
  });
  db = await runtime.getD1Database('DRAFTS', 'hustle-approval-d1-test');
  const migration = new URL('../../../Trinity/migrations-hustle-approval/0001_receipts.sql', import.meta.url);
  await db.batch((await readFile(migration, 'utf8')).split(';')
    .map((statement) => statement.trim()).filter(Boolean).map((statement) => db.prepare(statement)));
});
after(async () => { await runtime?.dispose(); });

test('preview returns exact text but durable row stores neither recipient, message nor token', async () => {
  const review = await prepareOfferApproval(db, owner, input, now);
  assert.equal(review.status, 'draft');
  assert.deepEqual(review.offer, input);
  const row = await db.prepare('SELECT * FROM hustle_offer_approvals WHERE id = ?').bind(review.id).first();
  const raw = JSON.stringify(row);
  for (const secret of [...Object.values(input), owner, review.token]) assert.equal(raw.includes(secret), false);
  assert.equal(row.approved_at, null);
  assert.equal(review.deliveryAvailable, false);
});

test('tampering with recipient, text, subject, token or authenticated owner cannot approve', async () => {
  const review = await prepareOfferApproval(db, owner, input, now);
  const otherReview = await prepareOfferApproval(db, owner, input, now);
  for (const [subject, candidate] of [
    [owner, { ...review, offer: { ...input, to: 'other@example.test' } }],
    [owner, { ...review, offer: { ...input, subject: input.subject + '.' } }],
    [owner, { ...review, offer: { ...input, body: input.body + ' ' } }],
    [owner, { ...review, token: otherReview.token }],
    ['not-the-owner', review],
  ]) assert.equal((await confirmOfferApproval(db, subject, candidate, now + 9)).status, 'review-invalid-or-expired');
  assert.equal((await db.prepare('SELECT approved_at FROM hustle_offer_approvals WHERE id = ?')
    .bind(review.id).first()).approved_at, null);
});

test('parallel approvals commit once, and neither answer implies delivery', async () => {
  const review = await prepareOfferApproval(db, owner, input, now);
  const [a,b] = await Promise.all([
    confirmOfferApproval(db, owner, review, now + 1),
    confirmOfferApproval(db, owner, review, now + 2),
  ]);
  assert.deepEqual([a.status, b.status].sort(), ['already-approved', 'approved']);
  assert.equal(a.approvedAt, b.approvedAt);
  for (const result of [a,b]) {
    assert.equal(result.sent, false);
    assert.equal(result.deliveryAvailable, false);
  }
  await assert.rejects(db.prepare('UPDATE hustle_offer_approvals SET sent_at = ? WHERE id = ?')
    .bind(now + 3, review.id).run(), /sent_at/);
});

test('expiry and malformed input fail closed', async () => {
  const review = await prepareOfferApproval(db, owner, input, now);
  assert.equal((await confirmOfferApproval(db, owner, review, review.expiresAt + 1)).status, 'review-invalid-or-expired');
  assert.equal((await prepareOfferApproval(db, owner, { ...input, to: 'a@example.test,b@example.test' }, now)).status, 'invalid');
  assert.equal((await prepareOfferApproval(db, owner, { ...input, subject: 'a\r\nb' }, now)).status, 'invalid');
  assert.equal((await prepareOfferApproval(db, '', input, now)).status, 'invalid');
});
