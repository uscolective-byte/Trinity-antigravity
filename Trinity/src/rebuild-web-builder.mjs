const headers = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const page = (title, body, head = '') => '<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
  esc(title) + '</title>' + head + '</head><body><main>' + body + '</main></body></html>';

const polishedStyle = 'html{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101522;color:#f8fafc;font:1rem/1.65 system-ui,sans-serif}main{box-sizing:border-box;width:min(92%,46rem);margin:2rem auto;padding:clamp(1.3rem,5vw,4rem);background:#192236;border:1px solid #42506c;border-top:5px solid #66e4be;border-radius:1.2rem;overflow-wrap:anywhere}h1{font-size:clamp(2rem,7vw,4rem);line-height:1.08;margin:0 0 1.4rem}p{color:#d8e2f4}';

export function buildStaticPage(title, description, variant = 'plain') {
  if (variant !== 'plain' && variant !== 'polished') throw new TypeError('Invalid page style');
  if (typeof title !== 'string' || typeof description !== 'string') throw new TypeError('Invalid page text');
  const name = title.trim(), copy = description.trim();
  if (!name || name.length > 100 || !copy || copy.length > 2000) throw new RangeError('Invalid page text length');
  return page(name, '<h1>' + esc(name) + '</h1>' +
    copy.split(/\r?\n/).filter((line) => line.trim()).map((line) => '<p>' + esc(line) + '</p>').join(''),
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; form-action \'none\'; base-uri \'none\'' +
    (variant === 'polished' ? '; style-src \'unsafe-inline\'"><style>' + polishedStyle + '</style>' : '">'));
}

function error(code, status, extra = {}) {
  return Response.json({error:code}, {status, headers:{...headers,...extra}});
}

async function readBrief(request) {
  const maxBytes = 20_000;
  if (!request.body || Number(request.headers.get('content-length')) > maxBytes) return null;
  const reader = request.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > maxBytes) {
        reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, {stream:true});
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// Mount only after caller authentication; no data is stored or sent elsewhere.
export async function handleWebBuilder(request, url, prefix) {
  if (url.pathname !== prefix + '/web-builder') return null;
  if (url.search) return error('not-found', 404);
  if (request.method === 'GET') {
    const body = '<a href="' + esc(prefix + '/') + '">Späť na Trinity</a><h1>Vytvoriť webstránku</h1>' +
      '<p>Stiahneš skutočný súbor HTML, ktorý otvoríš v prehliadači. Nič sa nezverejní ani neuloží na server.</p>' +
      '<form method="post" action="' + esc(prefix + '/web-builder') + '">' +
      '<p><label>Názov stránky <input name="title" required maxlength="100"></label></p>' +
      '<p><label>Text stránky <textarea name="description" rows="8" cols="44" required maxlength="2000"></textarea></label></p>' +
      '<button type="submit">Vytvoriť a stiahnuť HTML</button></form>';
    return new Response(page('Vytvoriť webstránku', body), {headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  }
  if (request.method !== 'POST') return error('method-not-allowed', 405, {allow:'GET, POST'});
  if (request.headers.get('origin') !== url.origin) return error('origin-not-allowed', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return error('unsupported-media-type', 415);
  }
  const raw = await readBrief(request);
  if (raw === null) return error('invalid-or-oversize-page', 400);
  const fields = new URLSearchParams(raw);
  if ([...fields].length !== 2 || fields.getAll('title').length !== 1 || fields.getAll('description').length !== 1) {
    return error('invalid-page-fields', 400);
  }
  let html;
  try { html = buildStaticPage(fields.get('title'), fields.get('description')); }
  catch { return error('invalid-page-text', 400); }
  return new Response(html, {headers:{...headers,
    'content-security-policy': headers['content-security-policy'].replace("form-action 'self'", "form-action 'none'"),
    'content-type':'text/html; charset=utf-8', 'content-disposition':'attachment; filename="trinity-web.html"',
  }});
}
