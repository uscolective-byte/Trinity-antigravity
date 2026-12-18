import { backgroundReport } from './background-cycle.mjs';
import embeddedPortal from './index.rebuild.js';

export async function routeProductionRequest(request, env, ctx) {
  return await serveMainWorkerChat(request, env, ctx, embeddedPortal)
    ?? forwardProductionCore(request, env);
}

const productionHost = 'auru.space';
const existingCorePaths = new Set(['/health', '/ready', '/mcp', '/connect/meta']);

const mainChatBindings = [
  'CHAT_MEMORY', 'ACCESS_AUDIENCE', 'ACCESS_ISSUER', 'ACCESS_OWNER_EMAIL', 'ACCESS_ADDITIONAL_OWNERS',
  'ACCESS_JWKS_FALLBACK', 'ACCESS_JWKS_VALID_UNTIL', 'AI', 'CHAT_MODEL',
  'PC_BRIDGE_SIGNAL_PROFILE', 'PC_BRIDGE_V3_SUMMARY',
];

// Opt in per release. The portal remains responsible for authorization; no legacy fallback.
export async function serveMainWorkerChat(request, env, ctx, portal) {
  const url = new URL(request.url);
  if (env.TRINITY_MAIN_CHAT_DIRECT !== 'true' || url.hostname !== productionHost ||
      !['/api/chat', '/api/workspace/chat'].includes(url.pathname)) return null;
  try {
    const scoped = { REBUILD_MODE: 'access-portal' };
    for (const name of mainChatBindings) if (env[name] !== undefined) scoped[name] = env[name];
    if (env.DB) scoped.readBackgroundReport = () => backgroundReport(env.DB);
    const reply = await portal.fetch(request, scoped, ctx);
    const response = new Response(reply.body, reply);
    response.headers.set('x-trinity-chat-runtime', 'main-worker');
    return response;
  } catch {
    return Response.json({ error:'trinity-chat-unavailable' }, {
      status:503,headers:{ 'cache-control':'no-store','x-content-type-options':'nosniff' },
    });
  }
}

export async function forwardProductionCore(request, env) {
  const url = new URL(request.url);
  if (url.hostname !== productionHost || existingCorePaths.has(url.pathname)) return null;

  if (url.pathname === '/workspace/' && request.method === 'GET') return Response.redirect('https://auru.space/workspace',308);

  // Keep the existing public surface and delegate Access verification to the portal.
  // An unavailable portal must never expose the legacy router as a fallback.
  try {
    if (typeof env.REBUILD_PORTAL_CORE?.fetch === 'function') {
      if (url.pathname === '/workspace') {
        url.pathname = '/';
        url.search = '';
        return await env.REBUILD_PORTAL_CORE.fetch(new Request(url,request));
      }
      return await env.REBUILD_PORTAL_CORE.fetch(request);
    }
  } catch {
    // Hide internal binding details from the public response.
  }
  return Response.json({ error: 'trinity-core-unavailable' }, {
    status: 503,
    headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}
