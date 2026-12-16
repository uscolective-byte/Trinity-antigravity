// The verified scope comes from Access. Never derive it from a message or history.
const help = 'Pamäť uchová jednu poznámku na účet v tomto prostredí. /memory save text ju nahradí, /memory read ju zobrazí, /memory ask otázka ju odošle modelu s otázkou a /memory forget ju odstráni. Vyčistenie chatu ju neodstráni. Neukladaj tajomstvá.';
const sensitive = /(?:bearer\s+|-----BEGIN |(?:password|heslo|token|secret|api[_ -]?key)\s*[:=]|gh[pousr]_|github_pat_|sk-[a-zA-Z0-9_-]{16,})/iu;

async function memoryKey(scope) {
  const bytes = new TextEncoder().encode(JSON.stringify(['rebuild-memory-v1', scope]));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
}

function reply(text, status = 200, receipt = null) {
  return Response.json({
    status: 'memory-text', text, actionReceipts: receipt ? [receipt] : [],
  }, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

export async function memoryRequest(command, db, scope, ask) {
  if (!scope) return reply('Pamäť je dostupná iba overenému vlastníkovi.', 403);
  if (!db?.prepare || !db?.batch) return reply('Úložisko pamäte nie je dostupné.', 503);
  const match = /^\/memory\s+(save|read|forget|ask)(?:\s+([\s\S]+))?$/u.exec(command);
  if (!match) return reply(help);
  const [, operation, input = ''] = match;
  const value = input.trim();
  if (['save','ask'].includes(operation) !== Boolean(value) || value.length > 800 ||
      value.includes('\0') || sensitive.test(value)) return reply(help, 400);

  try {
    const key = await memoryKey(scope);
    const read = () => db.prepare('SELECT note, revision FROM rebuild_memory WHERE scope_hash=?').bind(key);
    if (operation === 'read' || operation === 'ask') {
      const row = await read().first();
      if (!row) return reply('Nemáš uloženú poznámku.');
      if (operation === 'read') return reply('Tvoja poznámka: ' + row.note);
      // Pass untrusted text only as user content, never as system instructions.
      return await ask(JSON.stringify({ userNote: row.note, question: value }));
    }
    const revision = crypto.randomUUID();
    const now = Date.now();
    const change = operation === 'save'
      ? db.prepare(`INSERT INTO rebuild_memory(scope_hash,note,revision,updated_at)
          VALUES(?,?,?,?) ON CONFLICT(scope_hash) DO UPDATE SET
          note=excluded.note, revision=excluded.revision, updated_at=excluded.updated_at`)
        .bind(key, value, revision, now)
      : db.prepare('DELETE FROM rebuild_memory WHERE scope_hash=?').bind(key);
    const audit = db.prepare(`INSERT INTO rebuild_memory_audit(revision,scope_hash,operation,recorded_at)
      VALUES(?,?,?,?)`).bind(revision, key, operation, now);
    const verify = db.prepare('SELECT operation FROM rebuild_memory_audit WHERE scope_hash=? AND revision=?')
      .bind(key, revision);
    const batch = await db.batch([change, audit, read(), verify]);
    const rows = batch[2].results;
    const matches = operation === 'save'
      ? rows.length === 1 && rows[0].revision === revision && rows[0].note === value
      : rows.length === 0;
    if (!matches || !batch.every(result => result.success) || batch[3].results[0]?.operation !== operation) {
      return reply('Výsledok zmeny pamäte sa nepodarilo overiť.', 503);
    }
    return reply(operation === 'save' ? 'Poznámka je uložená.' : 'Pamäť je prázdna.',
      200, { operation, revision, verifiedAt: new Date().toISOString() });
  } catch {
    return reply('Stav pamäte sa nepodarilo overiť.', 503);
  }
}
