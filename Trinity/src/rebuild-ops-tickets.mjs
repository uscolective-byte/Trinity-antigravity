// The caller supplies a server-verified owner scope. This store records decisions only.
const operation = 'review-note';
const execution = 'not-executed';
const encoder = new TextEncoder();
const fields = 'id, args_hash, operation, title, status, created_at, decided_at';
const terminal = new Set(['approved', 'rejected']);
const controls = /[\p{Cc}\p{Cf}\p{Cs}]/u;
const validScope = (value) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= 512 && !controls.test(value);
const invalid = () => ({ status: 'invalid', execution });

async function digest(...args) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(args)));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
const ownerKey = (scope) => digest('trinity-ops-owner-v1', scope);
const rowView = (row) => ({
  status: row.status, approvalId: row.id, argsHash: row.args_hash,
  operation: row.operation, title: row.title, createdAt: row.created_at,
  decidedAt: row.decided_at, execution,
});

export async function createOpsTicket(db, scope, title) {
  if (!validScope(scope) || typeof title !== 'string' || title.length > 160 || controls.test(title)) return invalid();
  title = title.trim().normalize('NFC');
  if (title.length === 0 || title.length > 160) return invalid();
  const id = crypto.randomUUID();
  const createdAt = Date.now();
  const [scopeHash, argsHash] = await Promise.all([ownerKey(scope), digest('trinity-ops-args-v1', operation, title)]);
  const row = await db.prepare(`
    INSERT INTO rebuild_ops_tickets (id, scope_hash, args_hash, operation, title, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?) RETURNING ${fields}
  `).bind(id, scopeHash, argsHash, operation, title, createdAt).first();
  if (!row) throw Error('ticket-write-unconfirmed');
  return rowView(row);
}

export async function listOpsTickets(db, scope) {
  if (!validScope(scope)) return invalid();
  const result = await db.prepare(`
    SELECT ${fields} FROM rebuild_ops_tickets WHERE scope_hash = ?
    ORDER BY created_at DESC, id DESC LIMIT 50
  `).bind(await ownerKey(scope)).all();
  return { status: 'ok', tickets: result.results.map(rowView) };
}

export async function decideOpsTicket(db, scope, input) {
  const { approvalId, argsHash, decision } = input ?? {};
  if (!validScope(scope) || typeof approvalId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(approvalId) ||
      typeof argsHash !== 'string' || !/^[0-9a-f]{64}$/.test(argsHash) || !terminal.has(decision)) return invalid();
  const key = await ownerKey(scope);
  const updated = await db.prepare(`
    UPDATE rebuild_ops_tickets SET status = ?, decided_at = MAX(?, created_at)
    WHERE id = ? AND scope_hash = ? AND args_hash = ? AND operation = 'review-note' AND status = 'pending'
    RETURNING ${fields}
  `).bind(decision, Date.now(), approvalId, key, argsHash).first();
  if (updated) return rowView(updated);
  const prior = await db.prepare(`
    SELECT ${fields} FROM rebuild_ops_tickets
    WHERE id = ? AND scope_hash = ? AND args_hash = ? AND operation = 'review-note'
  `).bind(approvalId, key, argsHash).first();
  if (!prior) return { status: 'not-found', execution };
  return prior.status === decision ? rowView(prior) : { status: 'conflict', execution };
}
