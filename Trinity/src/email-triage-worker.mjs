import { connectGmailReadOnly, pollMailbox } from './email-watch.mjs';

export function emailStore(db) {
  return {
    cursor: async (account) =>
      (await db.prepare('SELECT history_id FROM email_cursor WHERE account = ?').bind(account).first())?.history_id ?? null,
    advance: async (account, previous, next) => {
      const statement = previous === null
        ? db.prepare('INSERT OR IGNORE INTO email_cursor (history_id, account) VALUES (?, ?)').bind(next, account)
        : db.prepare('UPDATE email_cursor SET history_id = ? WHERE account = ? AND history_id = ?').bind(next, account, previous);
      return (await statement.run()).meta.changes === 1;
    },
    has: async (account, id) => Boolean(await db.prepare(
      'SELECT 1 FROM email_items WHERE account = ? AND message_id = ?'
    ).bind(account, id).first()),
    put: async (account, id, result) => db.prepare(
      'INSERT OR IGNORE INTO email_items (account, message_id, category, priority, report, draft) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(account, id, result.category, result.priority, result.report, result.draft).run(),
    list: async (account) => (await db.prepare(`
      SELECT message_id, category, priority, report, draft, created_at FROM email_items
      WHERE account = ? AND created_at >= datetime('now', '-30 days')
      ORDER BY CASE priority WHEN 'immediate' THEN 0 WHEN 'today' THEN 1 ELSE 2 END,
        created_at DESC, message_id DESC LIMIT 50
    `).bind(account).all()).results,
    prune: async (account) => db.prepare(
      "DELETE FROM email_items WHERE account = ? AND created_at < datetime('now', '-30 days')"
    ).bind(account).run()
  };
}

function accountFrom(env) {
  const account = env.EMAIL_TRIAGE_ACCOUNT;
  return typeof account === 'string' && /^[a-z][a-z0-9_-]{0,40}$/.test(account) ? account : null;
}

export async function syncEmail(env, fetcher = fetch) {
  if (env.EMAIL_TRIAGE_ENABLED !== 'true') return { status: 'disabled', reviewed: 0 };
  const account = accountFrom(env);
  if (!account || !env.EMAIL_TRIAGE_DB) throw new Error('triage_not_configured');
  const gmail = await connectGmailReadOnly({
    clientId: env.EMAIL_TRIAGE_GMAIL_CLIENT_ID,
    clientSecret: env.EMAIL_TRIAGE_GMAIL_CLIENT_SECRET,
    refreshToken: env.EMAIL_TRIAGE_GMAIL_REFRESH_TOKEN,
    mailbox: env.EMAIL_TRIAGE_GMAIL_MAILBOX
  }, fetcher);
  const store = emailStore(env.EMAIL_TRIAGE_DB);
  const result = await pollMailbox({ account, gmail, store });
  await store.prune(account);
  return result;
}

const response = (data, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

// Only deploy with no public routes, workers.dev or previews. Readers must use an
// explicitly configured service binding behind the existing verified owner gate.
export default {
  async fetch(request, env) {
    if (env.EMAIL_TRIAGE_ENABLED !== 'true' || request.method !== 'GET' ||
        new URL(request.url).pathname !== '/internal/email-triage/reports') {
      return response({ error: 'not_found' }, 404);
    }
    const account = accountFrom(env);
    if (!account || !env.EMAIL_TRIAGE_DB) return response({ error: 'not_configured' }, 503);
    try {
      return response({ items: await emailStore(env.EMAIL_TRIAGE_DB).list(account) });
    } catch {
      return response({ error: 'reports_unavailable' }, 503);
    }
  },
  scheduled(_event, env, ctx) {
    ctx.waitUntil(syncEmail(env).catch((error) => {
      const candidate = error?.message;
      const code = typeof candidate === 'string' &&
        /^(?:gmail_[a-z_]+|invalid_[a-z_]+|triage_not_configured|(?:gmail_[a-z_]+|oauth_refresh):[0-9]{3})$/.test(candidate)
        ? candidate : 'sync_failed';
      // Do not log provider bodies, mailbox identity, access tokens, or message content.
      console.warn('email_triage', code);
      throw new Error(code);
    }));
  }
};
