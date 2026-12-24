import { triageEmail } from './email-triage.mjs';

const readOnlyScope = 'https://www.googleapis.com/auth/gmail.readonly';
const gmailBase = 'https://gmail.googleapis.com/gmail/v1/users/me/';
const historyId = (id) => typeof id === 'string' && /^\d{1,40}$/.test(id);
const messageId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);

async function json(response, action) {
  if (!response.ok) throw new Error(`${action}:${response.status}`);
  return response.json();
}

export async function connectGmailReadOnly({ clientId, clientSecret, refreshToken, mailbox }, fetcher = fetch) {
  if (![clientId, clientSecret, refreshToken, mailbox].every(v => typeof v === 'string' && v.trim())) {
    throw new Error('gmail_not_configured');
  }
  const token = await json(await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST', redirect: 'error',
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret,
      refresh_token: refreshToken, grant_type: 'refresh_token' })
  }), 'oauth_refresh');
  const scopes = new Set(String(token.scope ?? '').split(/\s+/).filter(Boolean));
  if (!token.access_token || scopes.size !== 1 || !scopes.has(readOnlyScope)) {
    throw new Error('gmail_readonly_scope_required');
  }
  const get = (path, params) => {
    const url = new URL(path, gmailBase);
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value) url.searchParams.set(key, value);
    }
    return fetcher(url.href, { method: 'GET', redirect: 'error',
      headers: { authorization: `Bearer ${token.access_token}` } });
  };
  const profile = await json(await get('profile'), 'gmail_profile');
  if (String(profile.emailAddress ?? '').trim().toLowerCase() !== mailbox.trim().toLowerCase()) {
    throw new Error('gmail_mailbox_mismatch');
  }
  if (!historyId(profile.historyId)) throw new Error('invalid_profile_history');
  return {
    baseline: profile.historyId,
    history: async (start, pageToken) => {
      const result = await get('history', {
        startHistoryId: start, pageToken, historyTypes: 'messageAdded', labelId: 'INBOX', maxResults: '100'
      });
      if (result.status === 404) throw new Error('gmail_history_expired');
      return json(result, 'gmail_history');
    },
    message: async (id) => {
      if (!messageId(id)) throw new Error('invalid_message_id');
      const result = await get(`messages/${id}`, { format: 'full',
        fields: 'id,labelIds,snippet,payload(headers)' });
      if (result.status === 404) return null;
      const item = await json(result, 'gmail_message');
      if (item.id !== id) throw new Error('gmail_message_mismatch');
      if (!item.labelIds?.includes('INBOX')) return null;
      const header = (name) => item.payload?.headers?.find(h => h.name?.toLowerCase() === name)?.value;
      return { from: header('from'), subject: header('subject'), snippet: item.snippet };
    }
  };
}

export async function pollMailbox({ account, gmail, store, maxPages = 8, maxMessages = 300 }) {
  const previous = await store.cursor(account);
  if (!previous) {
    if (!historyId(gmail.baseline)) throw new Error('invalid_profile_history');
    await store.advance(account, null, gmail.baseline);
    return { status: 'initialized_from_now', reviewed: 0 };
  }
  if (!historyId(previous)) throw new Error('invalid_saved_cursor');
  const ids = new Set();
  const tokens = new Set();
  let next, latest;
  for (let page = 0; ; page++) {
    if (page >= maxPages) throw new Error('gmail_history_page_limit');
    const data = await gmail.history(previous, next);
    for (const event of data.history ?? []) {
      for (const entry of event.messagesAdded ?? []) {
        const id = entry.message?.id;
        if (!messageId(id)) throw new Error('invalid_message_id');
        ids.add(id);
        if (ids.size > maxMessages) throw new Error('gmail_history_message_limit');
      }
    }
    next = data.nextPageToken;
    if (!next) {
      latest = data.historyId;
      break;
    }
    if (tokens.has(next)) throw new Error('gmail_history_page_loop');
    tokens.add(next);
  }
  if (!historyId(latest) || BigInt(latest) < BigInt(previous)) throw new Error('invalid_history_cursor');
  let reviewed = 0;
  for (const id of ids) {
    if (await store.has(account, id)) continue;
    const message = await gmail.message(id);
    if (!message) continue;
    await store.put(account, id, triageEmail(message));
    reviewed++;
  }
  const advanced = await store.advance(account, previous, latest);
  return { status: advanced ? 'synced' : 'overlapping_poll', reviewed };
}
