const installIcons = {
  192: 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAACWElEQVR4nO3SUQkCAQBEwWthA6tY1Wb+m8AOPuFcbuAFWNg5bveH9HXH6Qs0HUBKAaQUQEoBpBRASgGkFEBKAaQUQEoBpBRASgGkFEBKAaQUQEoBpBRASgGkFEBKAaQUQEoBpBRASgGkFEBKAaQUQEoBpBRASgGkFEBKAaQUQEoBpBRASgGkFEBKAaQUQEoBpBRASgGkFEBKnQPo+Xrr5wEkgAACCKDRABJAAAEE0GgACSCAAAJoNIAEEEAAATQaQAIIIIAAGg0gAQQQQACNBpAAAggggEYDSAABBNB1mn7uTwIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKAQRQCiCAUgABlAIIoBRAAKUAAigFEEApgABKXRqQegApBZBSACkFkFIAKQWQUgApBZBSACkFkFIAKQWQUgApBZBSACkFkFIAKQWQUgApBZBSACkFkFIAKQWQUgApBZBSACkFkFIAKQWQUgApBZBSACkFkFIAKQWQUgApBZBSACkFkFIAKQWQUgApBZBSH4w1EHOWjmADAAAAAElFTkSuQmCC',
  512: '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iy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkA1eILLgAcJgBUiy+4AHCYAFAtvuACwGECQLX4ggsAhwkAwCgBABglAACjBABglAAAjBIAgFECADBKAABGCQDAKAEAGCUAAKMEAGCUAACMEgCAUQIAMEoAAEYJAMAoAQAYJQAAowQAYJQAAIwSAIBRAgAwSgAARgkAwCgBABglAACjBABglAAAjBIAgFECADBKAABGCQDAKAEAGCUAAKMEAGCUAACMEgCAUQIAMEoAAEYJAMAoAQAYJQAAowQAYJQAAIwSAIBRAgAwSgAARgkAwCgBABglAACjBABglAAAjBIAgFECADBKAABGCQDAKAEAGCUAAKMEAGCUAACMEgCAUQIAMEoAAEYJAMAoAQAYJQAAowQAYJQAAIwSAIBRAgAwSgAARgkAwCgBABglAACjBABglAAAjBIAgFECADBKAABGCQDAKAEAGCUAAKMEAGCUAACMEgCAUQIAMEoAAEYJAMAoAQAYJQAAowQAYJQAAIwSAIBRAgAwSgAARgkAwCgBABglAACjBABglAAAjBIAgFECADBKAABGCQDAKAEAGCUAAKMEAGCUAACMEgCAUQIAMEoAAEYJAMAoAQAYJQAAowQAYJQAAIwSAIBRAgAwSgAARv0Hc8at06xFCNIAAAAASUVORK5CYII=',
};
const noStore = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const htmlPolicy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const icon = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#172647"/><path d="M104 120h304v64H288v208h-64V184H104z" fill="#a8e7f2"/></svg>';
const style = ':root{color-scheme:dark;font:100%/1.5 system-ui;background:#10192d;color:#eef6ff}body{margin:0}main{max-width:36rem;margin:auto;padding:1.25rem}a{color:#a8e7f2}input,button{box-sizing:border-box;width:100%;margin:.3rem 0 .8rem;padding:.75rem;font:inherit;border:1px solid #7691b4;border-radius:.5rem}input{background:#172647;color:#fff}button{background:#a8e7f2;color:#14243f;font-weight:700}#result{overflow-wrap:anywhere;white-space:pre-line}';
const app = [
  "const form = document.querySelector('#repo-form');",
  "const result = document.querySelector('#result');",
  "form.addEventListener('submit', async (event) => {",
  "  event.preventDefault();",
  "  const button = form.querySelector('button');",
  "  button.disabled = true;",
  "  result.textContent = 'Hľadám verejný repozitár…';",
  "  try {",
  "    const url = new URL('api/github', location.href);",
  "    url.searchParams.set('repo', form.elements.repo.value);",
  "    const response = await fetch(url);",
  "    const repo = await response.json();",
  "    if (!response.ok) {",
  "      result.textContent = ({'invalid-repo':'Použi formát vlastník/repozitár.', 'github-not-found':'Verejný repozitár sa nenašiel.', 'github-rate-limited':'GitHub obmedzil počet požiadaviek. Skús neskôr.'})[repo.error] || 'GitHub teraz neodpovedá.';",
  "      return;",
  "    }",
  "    result.textContent = repo.name + '\\nHviezdičky: ' + repo.stars + '\\nPredvolená vetva: ' + (repo.defaultBranch || 'neuvedená') + (repo.archived ? '\\nArchivovaný repozitár' : '');",
  "  } catch { result.textContent = 'Výsledok nie je dostupný.'; }",
  "  finally { button.disabled = false; }",
  "});",
].join('\n');

function send(body, type, extra = {}) {
  return new Response(body, { headers: { ...noStore, 'content-type': type, ...extra } });
}
const json = (body, status = 200) => Response.json(body, { status, headers: noStore });
const method = () => new Response(null, { status: 405, headers: { ...noStore, allow: 'GET' } });
const esc = (s) => s.replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]);
const repoName = /^([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9_.-]{1,100})$/i;

async function boundedJSON(response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error('missing-body');
  try {
    let count = 0;
    let message = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(message + decoder.decode());
      count += value.byteLength;
      if (count > 65_536) {
        reader.cancel().catch(() => {});
        throw Error('body-too-large');
      }
      message += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

async function readGitHub(target, decode, fetcher, timeoutMs) {
  const controller = new AbortController();
  const remote = async () => {
    // This Worker's compatibility date predates fetch_redirect_error.
    // Manual redirect mode never follows Location; reject any redirect response below.
    const response = await fetcher(target, {
      method: 'GET', redirect: 'manual', signal: controller.signal,
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'Trinity-Mobile-Pilot' },
    });
    if (!response.ok) {
      response.body?.cancel().catch(() => {});
      if (response.status === 404) return json({ error: 'github-not-found' }, 404);
      if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
        return json({ error: 'github-rate-limited' }, 429);
      }
      return json({ error: 'github-unavailable' }, 502);
    }
    return decode(await boundedJSON(response));
  };
  let timer;
  try {
    return await Promise.race([remote(), new Promise((resolve) => {
      timer = setTimeout(() => { controller.abort(); resolve(json({ error: 'github-unavailable' }, 504)); }, timeoutMs);
    })]);
  } catch {
    return json({ error: 'github-unavailable' }, 502);
  } finally {
    clearTimeout(timer);
  }
}

export async function githubLookup(url, fetcher = globalThis.fetch, timeoutMs = 3500) {
  const values = url.searchParams.getAll('repo');
  const match = values.length === 1 && repoName.exec(values[0].trim());
  if (!match || match[2] === '.' || match[2] === '..') return json({ error: 'invalid-repo' }, 400);
  const target = 'https://api.github.com/repos/' + match[1] + '/' + match[2];
  return readGitHub(target, repo => {
    if (repo?.private !== false || repo.full_name?.toLowerCase?.() !== (match[1] + '/' + match[2]).toLowerCase()
        || !Number.isSafeInteger(repo.stargazers_count) || repo.stargazers_count < 0) {
      return json({ error: 'github-unavailable' }, 502);
    }
    return json({
      name: repo.full_name, stars: repo.stargazers_count, archived: repo.archived === true,
      defaultBranch: typeof repo.default_branch === 'string' ? repo.default_branch.slice(0, 100) : '',
    });
  }, fetcher, timeoutMs);
}

// Standalone read-only capability. Only the canonical public repo and main
// branch are accepted; callers cannot supply a host, repository or credential.
export async function githubLatestTrinityCommit(fetcher = globalThis.fetch, timeoutMs = 3500) {
  const repository = 'uscolective-byte/Trinity-antigravity';
  const branch = 'main';
  const target = 'https://api.github.com/repos/' + repository + '/commits?sha=main&per_page=1';
  return readGitHub(target, payload => {
    const item = Array.isArray(payload) && payload.length === 1 ? payload[0] : null;
    const sha = item?.sha;
    const timestamp = item?.commit?.committer?.date;
    const message = item?.commit?.message;
    if (typeof sha !== 'string' || !/^[a-f0-9]{40}$/.test(sha) ||
        typeof timestamp !== 'string' || !Number.isFinite(Date.parse(timestamp)) ||
        typeof message !== 'string' || !message.trim()) {
      return json({ error: 'github-unavailable' }, 502);
    }
    const title = message.trim().split(/\r?\n/, 1)[0].slice(0, 240);
    return json({
      repository, branch, sha, title, committedAt: new Date(timestamp).toISOString(),
      url: 'https://github.com/' + repository + '/commit/' + sha,
      source: 'github-public-api', actionReceipts: [],
    });
  }, fetcher, timeoutMs);
}

export function handleMobile(request, url, prefix, { fetcher = globalThis.fetch, timeoutMs = 3500 } = {}) {
  if (prefix !== '' && prefix !== '/trinity-rebuild') return null;
  const path = url.pathname.slice(prefix.length);
  const base = prefix + '/mobile/';
  if (!['/mobile/', '/mobile/manifest.webmanifest', '/mobile/icon.svg', '/mobile/icon-192.png', '/mobile/icon-512.png', '/mobile/app.js', '/mobile/style.css',
    '/mobile/api/github'].includes(path) || !url.pathname.startsWith(base)) return null;
  if (request.method !== 'GET') return method();
  switch (path) {
    case '/mobile/':
      return send('<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#172647"><title>Trinity Mobile</title><link rel="manifest" href="manifest.webmanifest"><link rel="stylesheet" href="style.css"><link rel="icon" href="icon.svg"><main><h1>Trinity Mobile</h1><p>Súkromný pilot. GitHub vyhľadávanie číta iba verejné repozitáre. Potrebuje internet a neprihlasuje sa do GitHubu.</p><p><a href="wallet/">Peňaženka Trinity</a></p><h2>Stav pripojení</h2><ul><li>GitHub: vyhľadávanie verejných repozitárov môžeš vyskúšať nižšie.</li><li>Meta/Instagram, WhatsApp, LinkedIn, Discord a kreatívne služby: nepripojené.</li><li>Tetrakis a šifrované správy medzi používateľmi: v tomto pilote nie sú zapnuté.</li></ul><p>Budúce pripojenia k účtom vyžadujú prihlásenie a súhlas každého používateľa. Prístup vlastníka sa nezdieľa.</p><p><a href="' + esc(prefix + '/') + '">Otvoriť chránený chat Trinity</a> · <a href="' + esc(prefix + '/learn/hustle?proposal=custom') + '">Návrh ponuky Hustle</a> (bez odoslania alebo platby)</p><form id="repo-form" action="api/github" method="get"><label for="repo">Vlastník/repozitár</label><input id="repo" name="repo" required maxlength="140" placeholder="napríklad nodejs/node" spellcheck="false" autocapitalize="off" autocomplete="off"><button type="submit">Vyhľadať na GitHube</button></form><p id="result" aria-live="polite"></p></main><script src="app.js" defer></script></html>',
        'text/html; charset=utf-8', { 'content-security-policy': htmlPolicy });
    case '/mobile/manifest.webmanifest':
      return send(JSON.stringify({
        id: base, name: 'Trinity Mobile', short_name: 'Trinity', lang: 'sk',
        start_url: base, scope: base, display: 'standalone', theme_color: '#172647', background_color: '#10192d',
        icons: [192, 512].map(size => ({ src: base + 'icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png', purpose: 'any' })),
      }), 'application/manifest+json');
    case '/mobile/icon-192.png': case '/mobile/icon-512.png':
      return send(Uint8Array.from(atob(installIcons[path.includes('-192') ? 192 : 512]), c => c.charCodeAt(0)), 'image/png');
    case '/mobile/icon.svg': return send(icon, 'image/svg+xml', { 'content-security-policy': "default-src 'none'" });
    case '/mobile/app.js': return send(app, 'application/javascript; charset=utf-8');
    case '/mobile/style.css': return send(style, 'text/css; charset=utf-8');
    case '/mobile/api/github': return githubLookup(url, fetcher, timeoutMs);
    default: return null;
  }
}
