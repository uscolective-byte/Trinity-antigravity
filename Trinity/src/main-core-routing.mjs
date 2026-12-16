const productionHost = 'auru.space';
const existingCorePaths = new Set(['/health', '/ready', '/mcp', '/connect/meta']);

export async function forwardProductionCore(request, env) {
  const url = new URL(request.url);
  if (url.hostname !== productionHost || existingCorePaths.has(url.pathname)) return null;

  // Keep the existing public surface and delegate Access verification to the portal.
  // An unavailable portal must never expose the legacy router as a fallback.
  try {
    if (typeof env.REBUILD_PORTAL_CORE?.fetch === 'function') {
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
