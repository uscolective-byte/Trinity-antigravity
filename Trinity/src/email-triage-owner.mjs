export const EMAIL_TRIAGE_PAGE = '/classic/email-triage';

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const priorities = { immediate: 'Dôležité', today: 'Dnes', daily: 'Denný prehľad' };

function page(content, status = 200) {
  return new Response(`<!doctype html><html lang="sk"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Antigravity · Pošta</title><style>
  :root{color-scheme:light dark}body{font:1rem/1.55 system-ui;margin:auto;max-width:48rem;padding:1.2rem}
  a{color:inherit}article{border:1px solid GrayText;border-radius:.9rem;margin:1rem 0;padding:1rem}
  h1,h2,p{margin-top:0}summary{cursor:pointer}small{color:GrayText}header{margin-bottom:1.2rem}
  </style><main><header><a href="/classic">‹ Antigravity</a><h1>Prehľad pošty</h1>
  <p>Iba na čítanie. Nič sa tu neodosiela, neplatí ani nepodpisuje.</p></header>${content}</main></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'
    }
  });
}

// Must only be called after Classic Recovery has verified both owner sessions.
export async function serveEmailTriageOwnerPage(env) {
  if (!env.EMAIL_TRIAGE_REPORTS?.fetch) return page('<p>Prehľad ešte nie je zapnutý.</p>', 503);
  try {
    const response = await env.EMAIL_TRIAGE_REPORTS.fetch(
      new Request('https://email-triage.internal/internal/email-triage/reports')
    );
    if (!response.ok) return page('<p>Prehľad pošty teraz nie je dostupný.</p>', 503);
    const { items } = await response.json();
    if (!Array.isArray(items)) throw new Error('invalid_reports');
    return page(items.slice(0, 50).map(item =>
      `<article><small>${escape(Object.hasOwn(priorities,item.priority) ? priorities[item.priority] : 'Prehľad')}</small>
      <h2>${escape(String(item.category ?? '').slice(0, 64))}</h2><p>${escape(String(item.report ?? '').slice(0, 500))}</p>
      ${item.draft ? `<details><summary>Neodoslaný návrh</summary><p>${escape(String(item.draft).slice(0, 500))}</p></details>` : ''}
      </article>`
    ).join('') || '<p>Zatiaľ nie sú žiadne spracované správy.</p>');
  } catch {
    return page('<p>Prehľad pošty teraz nie je dostupný.</p>', 503);
  }
}
