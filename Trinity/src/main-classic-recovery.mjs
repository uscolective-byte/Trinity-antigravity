import { verifyRebuildAccess } from './rebuild-access.js';

const assets = new Set([
  '/auth-bootstrap.js', '/chat.js', '/ghost-crypto.js', '/mobile-device.js', '/spotify.js',
  '/chat.css', '/builder.css', '/garage.css', '/mobile.css', '/theme.css',
  '/manifest.json', '/mobile-icon-192.png', '/tetrakis-logo.png',
]);
const signIn = new Set(['/api/auth/config', '/auth/google/start', '/auth/google/callback']);
const ownerReads = new Set([
  '/api/auth/me', '/api/assistant/status', '/api/assistant/sessions', '/api/assistant/history',
  '/api/assistant/hustle/overview', '/api/assistant/domains', '/api/ghost/me',
]);
const failure = (status, error) => Response.json({ error }, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});
const normalize = (email) => typeof email === 'string' ? email.trim().toLowerCase() : '';

// Off by default. This is only the private classic recovery entry, not a legacy-router fallback.
export async function serveClassicRecovery(request, env, ctx, legacy, authenticate, ownerMatches, verify = verifyRebuildAccess) {
  const url = new URL(request.url);
  if (env.TRINITY_CLASSIC_OWNER_PREVIEW !== 'true' || url.origin !== 'https://auru.space') return null;
  const path = url.pathname;
  const home = path === '/classic' || path === '/classic/';
  if (!home && !assets.has(path) && !signIn.has(path) && !ownerReads.has(path)) return null;
  if (request.method !== 'GET') return failure(405, 'classic-preview-read-only');
  let edgeEmail = '';
  try {
    if (!normalize(env.ACCESS_OWNER_EMAIL) ||
      !await verify(request, env, ctx, undefined, (_source, email) => { edgeEmail = normalize(email); }) ||
      !edgeEmail || !ownerMatches(env, edgeEmail)) return failure(403, 'owner-required');
  } catch { return failure(403, 'owner-required'); }

  if (ownerReads.has(path)) {
    try {
      // The old application still verifies its own session. Both layers must identify
      // the same configured owner, even if a different owner alias can sign in elsewhere.
      const user = await authenticate(request, env);
      if (user?.role !== 'owner' || normalize(user?.email) !== edgeEmail) return failure(403, 'matching-owner-session-required');
    } catch { return failure(403, 'matching-owner-session-required'); }
  }

  if (home) {
    // Drop legacy device/mode query overrides; the original desktop shell adapts to mobile.
    url.pathname = '/';
    url.search = '';
  }
  if (path === '/api/assistant/domains') {
    // Legacy GET supports an auto_seed switch. It must not reach the old handler.
    for (const key of [...url.searchParams.keys()]) {
      if (!['status', 'listing_type', 'search'].includes(key)) url.searchParams.delete(key);
    }
  }
  try {
    const response = await legacy.fetch(new Request(url, request), env, ctx);
    const safe = new Response(response.body, response);
    safe.headers.set('cache-control', 'private, no-store');
    safe.headers.set('x-trinity-classic-mode', 'owner-preview');
    return safe;
  } catch { return failure(503, 'classic-preview-unavailable'); }
}
