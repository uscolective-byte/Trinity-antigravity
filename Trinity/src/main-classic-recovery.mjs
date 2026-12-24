import { verifyRebuildAccess } from './rebuild-access.js';
import { forwardProductionCore } from './main-core-routing.mjs';
import { EMAIL_TRIAGE_PAGE, serveEmailTriageOwnerPage } from './email-triage-owner.mjs';

const assets = new Set([
  '/auth-bootstrap.js', '/chat.js', '/ghost-crypto.js', '/mobile-device.js', '/spotify.js',
  '/app.js', '/style.css',
  '/chat.css', '/builder.css', '/garage.css', '/mobile.css', '/theme.css',
  '/manifest.json', '/mobile-icon-192.png', '/tetrakis-logo.png',
]);
const signIn = new Set([
  '/api/auth/config', '/auth/google/start', '/auth/google/callback',
  '/api/auth/google/start', '/api/auth/google/callback',
]);
const classicChat = new Set(['/api/assistant/chat', '/api/assistant/chat/stream']);
const disabledLogin = new Set(['/api/ops/dev-login', '/api/ops/redeem', '/api/ops/login', '/api/auth/register', '/api/auth/login']);
const maxChatBody = 16_384;
const ownerReads = new Set([
  EMAIL_TRIAGE_PAGE, '/api/auth/me', '/api/assistant/status', '/api/assistant/sessions', '/api/assistant/history',
  '/api/assistant/hustle/overview', '/api/assistant/domains', '/api/ghost/me',
]);
const failure = (status, error) => Response.json({ error }, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});
const normalize = (email) => typeof email === 'string' ? email.trim().toLowerCase() : '';

async function boundedJSON(request) {
  if (!/^application\/json(?:$|;)/i.test(request.headers.get('content-type') || '')) return null;
  if (Number(request.headers.get('content-length') || 0) > maxChatBody || !request.body) return null;
  const reader = request.body.getReader(), chunks = [];
  let length = 0;
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxChatBody) { void reader.cancel().catch(() => {}); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  } catch { return null; }
  finally { reader.releaseLock(); }
}

async function serveClassicChat(request, dispatchWorkspace) {
  if (request.headers.get('origin') !== 'https://auru.space') return failure(403, 'origin-required');
  const input = await boundedJSON(request);
  if (!input || typeof input.message !== 'string' || !input.message.trim() || input.message.length > 4000) {
    return failure(400, 'invalid-message');
  }
  // Existing portal owns inference, deterministic tools and truth checks. Never pass
  // old engine, sessions, allow_files or remember flags into the new boundary.
  const headers = new Headers({'content-type':'application/json','origin':'https://auru.space'});
  for (const key of ['cf-access-jwt-assertion','cookie']) {
    const value = request.headers.get(key); if (value) headers.set(key,value);
  }
  const reply = await dispatchWorkspace(new Request('https://auru.space/api/workspace/chat',{
    method:'POST', headers, body:JSON.stringify({message:input.message.trim()}), signal:request.signal,
  }));
  if (!reply?.ok) return failure(reply?.status === 403 ? 403 : 503, 'modern-chat-unavailable');
  try {
    const output = await reply.json();
    if (typeof output?.text !== 'string' || !output.text.trim()) return failure(503, 'modern-chat-no-answer');
    // The classic client parses one JSON event per line. This is the real completed reply.
    return new Response(JSON.stringify({type:'delta',text:output.text})+'\n',{
      headers:{'content-type':'application/x-ndjson; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff'},
    });
  } catch { return failure(503, 'modern-chat-no-answer'); }
}

// Both switches are opt-in. The old shell is never an unauthenticated fallback.
export async function serveClassicRecovery(request, env, ctx, legacy, authenticate, ownerMatches, verify = verifyRebuildAccess,
  dispatchWorkspace = input => forwardProductionCore(input, env)) {
  const url = new URL(request.url);
  if (env.TRINITY_CLASSIC_OWNER_PREVIEW !== 'true' || url.origin !== 'https://auru.space') return null;
  const path = url.pathname;
  const primary = env.TRINITY_CLASSIC_HOME === 'true';
  const home = path === '/classic' || path === '/classic/' || (primary && path === '/');
  const isChat = primary && classicChat.has(path);
  const isDisabledLogin = primary && disabledLogin.has(path);
  const isLogout = primary && path === '/api/ops/logout';
  if (!home && !isChat && !isDisabledLogin && !isLogout && !assets.has(path) && !signIn.has(path) && !ownerReads.has(path)) return null;
  const method = isChat || isDisabledLogin || isLogout ? 'POST' : 'GET';
  if (request.method !== method) return failure(405, 'classic-method-not-allowed');
  let edgeEmail = '';
  try {
    if (!normalize(env.ACCESS_OWNER_EMAIL) ||
      !await verify(request, env, ctx, undefined, (_source, email) => { edgeEmail = normalize(email); }) ||
      !edgeEmail || !ownerMatches(env, edgeEmail)) return failure(403, 'owner-required');
  } catch { return failure(403, 'owner-required'); }

  // The workspace verifies Access independently. Never issue a legacy session here.
  if (primary && path === '/' && env.TRINITY_UNIFIED_CORE === 'true' &&
      !['pending','denied'].includes(url.searchParams.get('auth'))) {
    let user;
    try {
      const cookie = request.headers.get('cookie') || '';
      user = await authenticate(new Request(url, {headers:{cookie}}), env);
    } catch { /* Expired or missing classic session. */ }
    if (user?.role !== 'owner' || normalize(user.email) !== edgeEmail) {
      return new Response(null, {status:303, headers:{
        location:'https://auru.space/workspace', 'cache-control':'private, no-store',
        'referrer-policy':'no-referrer',
      }});
    }
  }

  if (isDisabledLogin) return failure(403, 'legacy-login-disabled');
  if (isLogout && request.headers.get('origin') !== 'https://auru.space') return failure(403,'origin-required');
  if (ownerReads.has(path) || isChat || isLogout) {
    try {
      // The old application still verifies its own session. Both layers must identify
      // the same configured owner, even if a different owner alias can sign in elsewhere.
      const user = await authenticate(request, env);
      if (user?.role !== 'owner' || normalize(user?.email) !== edgeEmail) return failure(403, 'matching-owner-session-required');
    } catch { return failure(403, 'matching-owner-session-required'); }
  }

  if (path === EMAIL_TRIAGE_PAGE) return serveEmailTriageOwnerPage(env);
  if (isChat) return serveClassicChat(request, dispatchWorkspace);
  if (path === '/api/auth/google/start') url.pathname = '/auth/google/start';
  if (home) {
    // Drop legacy device/mode query overrides; the original desktop shell adapts to mobile.
    url.pathname = '/';
    const auth = url.searchParams.get('auth');
    url.search = '';
    if (primary && (auth === 'denied' || auth === 'pending')) url.searchParams.set('auth',auth);
  }
  if (path === '/api/assistant/domains') {
    // Legacy GET supports an auto_seed switch. It must not reach the old handler.
    for (const key of [...url.searchParams.keys()]) {
      if (!['status', 'listing_type', 'search'].includes(key)) url.searchParams.delete(key);
    }
  }
  try {
    const response = await legacy.fetch(new Request(url, request), env, ctx);
    let safe;
    if (primary && home && response.ok && response.headers.get('content-type')?.includes('text/html')) {
      const markup = (await response.text())
        .replace(/id="(?:auth-tab-register|credentials-form|toggle-legacy-key-btn)"/g,match=>match+' hidden');
      // Keep the original shell. Add a plain, accessible way back to the modern workspace.
      const link = '<nav aria-label="Trinity" style="position:fixed;right:12px;bottom:12px;z-index:500"><a href="/workspace" style="display:inline-block;padding:10px 14px;border:1px solid #625271;background:#211a2d;color:white;border-radius:8px">Nový pracovný priestor</a></nav>';
      const withEmail = env.EMAIL_TRIAGE_REPORTS?.fetch
        ? markup.replace('<div class="sidebar-legal-links">', '<div class="sidebar-legal-links"><a href="/classic/email-triage">Pošta</a>')
        : markup;
      safe = new Response(withEmail.replace(/<\/body>/i,link+'</body>'),response);
      safe.headers.delete('content-length');
    } else if (primary && response.ok && (path === '/chat.js' || path === '/auth-bootstrap.js')) {
      let js = await response.text();
      if (path === '/chat.js') {
        // Do not install the historic service worker on the current production root.
        js = js.replace("if(typeof window!=='undefined'&&'serviceWorker' in navigator && location.protocol==='https:'){", 'if(false){');
        js = js.replaceAll('requestController.signal.throwIfAborted()', "(requestController.signal.aborted && (()=>{throw new DOMException('Stopped','AbortError');})())");
      } else {
        js = js.replace('let response,data;', 'let response,data;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);')
          .replace('signal:AbortSignal.timeout(10000)','signal:controller.signal')
          .replace("throw new Error('Server did not return a valid response. Check your connection and try again.');\n    }",
            "throw new Error('Server did not return a valid response. Check your connection and try again.');\n    }finally{clearTimeout(timeout);}");
      }
      safe = new Response(js,response);
      safe.headers.delete('content-length');
    } else {
      safe = new Response(response.body,response);
    }
    safe.headers.set('cache-control', 'private, no-store');
    safe.headers.set('x-trinity-classic-mode', primary && path === '/' ? 'owner-home' : 'owner-preview');
    return safe;
  } catch { return failure(503, 'classic-preview-unavailable'); }
}
