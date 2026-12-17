// A deliberately bounded reader for public documentation. No cookies or tokens are forwarded.
const allowed = new Map([
  ['developers.cloudflare.com', /^\/(?:workers|d1|r2|kv|agents|browser-rendering|cloudflare-one)(?:\/|$)/],
  ['developer.mozilla.org', /^\/(?:en-US|sk)\/docs\//],
  ['www.o2.sk', /^\/(?:podpora|ponuka\/mobilne-sluzby)(?:\/|$)/],
]);

export function parsePublicPage(raw) {
  if (typeof raw !== 'string' || raw.length > 420 || !/^https:\/\//.test(raw) ||
    /[^\x21-\x7e]|[@\\%?#]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !allowed.get(url.hostname)?.test(url.pathname)) return null;
    return url;
  } catch { return null; }
}

const entities = {'amp':'&','lt':'<','gt':'>','quot':'"','apos':"'",'nbsp':' '};
const plain = (s) => s.replace(/<[^<>]{0,800}>/g, ' ')
  .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, key) => key === '#39' ? "'" : entities[key])
  .replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ').trim();

function extract(html) {
  const clean = html.replace(/<!--[\s\S]*?(?:-->|$)/g, ' ')
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ');
  const title = plain(/<title\b[^>]*>([^<]{1,600})<\/title\s*>/i.exec(clean)?.[1] || '').slice(0,200);
  const scope = /<main\b[^>]*>([\s\S]*?)(?:<\/main\s*>|$)/i.exec(clean)?.[1] || clean;
  const lines = [...scope.matchAll(/<(h[12]|p)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)]
    .map(x => plain(x[2]).slice(0,220)).filter(x => x.length>10).slice(0,6);
  return {title, lines};
}

async function derive(url, fetcher, controller) {
  const response = await fetcher(url.href,{method:'GET',redirect:'manual',signal:controller.signal,
    headers:{accept:'text/html', 'user-agent':'Trinity-Public-Docs-Reader'}});
  if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type')||'')) {
    await response.body?.cancel().catch(()=>{});
    return {ok:false,reason:response.status>=300 && response.status<400?'redirect':'unavailable'};
  }
  const reader = response.body?.getReader();
  if (!reader) return {ok:false,reason:'unavailable'};
  const decoder = new TextDecoder();
  let total=0, html='';
  try {
    while(total<262144) {
      const {value,done}=await reader.read();
      if(done) break;
      const take=value.subarray(0,262144-total);
      html+=decoder.decode(take,{stream:true});
      total+=take.byteLength;
    }
    html+=decoder.decode();
  } finally { reader.cancel().catch(()=>{}); reader.releaseLock(); }
  const sample=extract(html);
  return sample.title && sample.lines.length
    ? {ok:true, source:url.href, ...sample, observedAt:new Date().toISOString()}
    : {ok:false,reason:'empty'};
}

export async function readPublicPage(raw, fetcher = globalThis.fetch, timeoutMs = 3500) {
  const url = parsePublicPage(raw);
  if (!url) return {ok:false,reason:'not-allowed'};
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([derive(url,fetcher,controller),new Promise(resolve=>{
      timer=setTimeout(()=>{controller.abort(); resolve({ok:false,reason:'timeout'});},timeoutMs);
    })]);
  } catch { return {ok:false,reason:'unavailable'}; } finally {clearTimeout(timer);}
}

