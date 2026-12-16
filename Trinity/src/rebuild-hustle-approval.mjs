// Approves immutable offers only. No transport method, fetch, or delivery state.
const encoder = new TextEncoder();
const approvalLifetimeMs = 15 * 60 * 1000;
const maxBodyBytes = 16_000;

async function digest(...fields) {
  const serialized = encoder.encode(JSON.stringify(fields));
  const result = await crypto.subtle.digest('SHA-256', serialized);
  return Array.from(new Uint8Array(result), (value) => value.toString(16).padStart(2, '0')).join('');
}

function validOffer(offer) {
  const { to, subject, body } = offer ?? {};
  if (typeof to !== 'string' || to.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) ||
      /[\x00-\x1f\x7f]/.test(to) || typeof subject !== 'string' || !subject.trim() ||
      subject.length > 200 || /[\x00-\x1f\x7f]/.test(subject) || typeof body !== 'string' ||
      !body.trim() || encoder.encode(body).length > maxBodyBytes) return null;
  return { to, subject, body };
}

function validOwner(ownerSubject) {
  return typeof ownerSubject === 'string' && ownerSubject.length > 0 && ownerSubject.length <= 512;
}

const noDelivery = { sent: false, deliveryAvailable: false };

// ownerSubject must come from the server-verified identity, not from a submitted form.
export async function prepareOfferApproval(db, ownerSubject, input, now = Date.now()) {
  const offer = validOffer(input);
  if (!offer || !validOwner(ownerSubject) || !Number.isSafeInteger(now) || now < 0 ||
      !Number.isSafeInteger(now + approvalLifetimeMs)) return { status: 'invalid' };
  const id = crypto.randomUUID();
  const token = crypto.randomUUID() + crypto.randomUUID();
  const expiresAt = now + approvalLifetimeMs;
  const [ownerHash, messageHash, tokenHash] = await Promise.all([
    digest('hustle-owner-v1', ownerSubject),
    digest('hustle-email-v1', offer.to, offer.subject, offer.body),
    digest('hustle-review-token-v1', token),
  ]);
  await db.prepare(`
    INSERT INTO hustle_offer_approvals (id, owner_hash, message_hash, token_hash, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `).bind(id, ownerHash, messageHash, tokenHash, expiresAt).run();
  return { status: 'draft', id, token, expiresAt, offer, ...noDelivery };
}

export async function confirmOfferApproval(db, ownerSubject, { id, token, offer } = {}, now = Date.now()) {
  const checked = validOffer(offer);
  if (!checked || !validOwner(ownerSubject) || !Number.isSafeInteger(now) || now < 0 ||
      typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id) ||
      typeof token !== 'string' || !/^[a-f0-9-]{72}$/.test(token)) {
    return { status: 'invalid', ...noDelivery };
  }
  const [ownerHash, messageHash, tokenHash] = await Promise.all([
    digest('hustle-owner-v1', ownerSubject),
    digest('hustle-email-v1', checked.to, checked.subject, checked.body),
    digest('hustle-review-token-v1', token),
  ]);
  // One conditional write: request concurrency cannot produce two approvals.
  const row = await db.prepare(`
    UPDATE hustle_offer_approvals SET approved_at = ?
    WHERE id = ? AND owner_hash = ? AND message_hash = ? AND token_hash = ?
      AND approved_at IS NULL AND expires_at >= ?
    RETURNING approved_at
  `).bind(now, id, ownerHash, messageHash, tokenHash, now).first();
  if (row) return { status: 'approved', approvedAt: row.approved_at, ...noDelivery };
  const prior = await db.prepare(`
    SELECT approved_at FROM hustle_offer_approvals
    WHERE id = ? AND owner_hash = ? AND message_hash = ? AND token_hash = ? AND approved_at IS NOT NULL
  `).bind(id, ownerHash, messageHash, tokenHash).first();
  return prior ? { status: 'already-approved', approvedAt: prior.approved_at, ...noDelivery } :
    { status: 'review-invalid-or-expired', ...noDelivery };
}
