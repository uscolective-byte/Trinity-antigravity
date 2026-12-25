import { attachOwnerTools } from './owner-tools.mjs';

import { connectionEvidence } from './rebuild-connection-status.mjs';
const productionHost = 'auru.space';
const existingCorePaths = new Set(['/health', '/ready', '/mcp', '/connect/meta']);

const mainChatBindings = [
  'CHAT_MEMORY', 'ACCESS_AUDIENCE', 'ACCESS_ISSUER', 'ACCESS_OWNER_EMAIL', 'ACCESS_ADDITIONAL_OWNERS', 'ACCESS_OWNER_ALIASES',
  'ACCESS_JWKS_FALLBACK', 'ACCESS_JWKS_VALID_UNTIL', 'AI', 'CHAT_MODEL',
  'PC_BRIDGE_SIGNAL_PROFILE', 'PC_BRIDGE_V3_SUMMARY',
];

const unifiedPortalBindings = [...mainChatBindings.filter(name => name !== 'CHAT_MEMORY'),
  'OPS_TICKETS', 'REVIEWED_KNOWLEDGE', 'TRINITY_DURABLE_CHAT_ENABLED',
];

const isProduction = url => url.origin === 'https://' + productionHost;
const unavailable = () => Response.json({ error: 'trinity-core-unavailable' }, {
  status: 503,
  headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

// The original shell and the workspace use this same gateway. The GitHub adapter
// keeps its separately scoped credential and is not an alternate chat engine.
export async function serveProductionWorkspace(request, env, ctx, workspace, advisoryTeam) {
  const url = new URL(request.url);
  if (url.hostname !== productionHost || existingCorePaths.has(url.pathname)) return null;
  if (!isProduction(url)) return Response.json({ error: 'https-required' }, {
    status: 403, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
  if (env.TRINITY_UNIFIED_CORE !== 'true' || url.pathname === '/github') {
    return await serveMainWorkerChat(request, env, ctx, workspace) ?? forwardProductionCore(request, env);
  }
  if (url.pathname === '/workspace/' && request.method === 'GET') return Response.redirect('https://auru.space/workspace', 308);
  if (url.pathname === '/workspace') {
    url.pathname = '/';
    url.search = '';
    request = new Request(url, request);
  }
  try {
    const scoped = { REBUILD_MODE: 'access-portal' };
    // Do not hand legacy DB, execution bindings or credentials to workspace routes.
    for (const name of unifiedPortalBindings) if (env[name] !== undefined) scoped[name] = env[name];
    attachOwnerTools(scoped, env);
    // Only an enumerated boolean manifest, never credentials or service bindings.
    if (url.pathname === '/settings') scoped.CONNECTOR_READINESS = connectionEvidence(env);
    if (url.pathname === '/api/workspace/chat') {
      if (advisoryTeam) scoped.advisoryTeam = advisoryTeam;
      // Only the explicit owner-verified workspace chat can reach the isolated preview bucket.
      if (env.DEV_SITE_PREVIEWS !== undefined) scoped.DEV_SITE_PREVIEWS = env.DEV_SITE_PREVIEWS;
    }
    const result = await workspace.fetch(request, scoped, ctx);
    const response = new Response(result.body, result);
    response.headers.set('x-trinity-workspace-runtime', 'main-worker');
    if (url.pathname === '/api/chat' || url.pathname === '/api/workspace/chat') {
      response.headers.set('x-trinity-chat-runtime', 'main-worker');
    }
    return response;
  } catch {
    // Never replay an authenticated action through the compatibility Worker.
    return unavailable();
  }
}

// Opt in per release. The portal remains responsible for authorization; no legacy fallback.
export async function serveMainWorkerChat(request, env, ctx, portal) {
  const url = new URL(request.url);
  if (env.TRINITY_MAIN_CHAT_DIRECT !== 'true' || url.hostname !== productionHost ||
      !['/api/chat', '/api/workspace/chat'].includes(url.pathname)) return null;
  try {
    const scoped = { REBUILD_MODE: 'access-portal' };
    for (const name of mainChatBindings) if (env[name] !== undefined) scoped[name] = env[name];
    attachOwnerTools(scoped, env);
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
