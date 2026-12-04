import { generateHustleOutput, hustleTaskSchema, isHustleWorkerMode } from './linkedin-hustle.js';
import { HttpError, readJSON } from './security.js';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/health' && request.method === 'GET') {
      let scoutReachable = false;
      try {
        if (env?.HUSTLE_SCOUT?.fetch) {
          const response = await env.HUSTLE_SCOUT.fetch('https://scout.internal/health', { method: 'GET', signal: AbortSignal.timeout(3000) });
          if (response.ok) {
            const body = await response.json();
            scoutReachable = body?.ok === true && body?.service === 'trinity-hustle-scout';
          }
        }
      } catch { /* Missing or failing binding remains unverified. */ }
      return Response.json({ ok: true, service: 'trinity-hustle', scout_reachable: scoutReachable, ai_configured: typeof env?.AI?.run === 'function', ai_inference_verified: false });
    }
    if (path === '/discover' && request.method === 'POST') {
      if (!env.HUSTLE_SCOUT) return Response.json({ ok: false }, { status: 503 });
      return env.HUSTLE_SCOUT.fetch(request);
    }
    if (path !== '/run') {
      return Response.json({ ok: false, error: 'Neznáma cesta.' }, { status: 404 });
    }
    if (request.method !== 'POST') {
      return Response.json({ ok: false, error: 'Použi metódu POST.' }, { status: 405, headers: { Allow: 'POST' } });
    }

    let input;
    try {
      input = await readJSON(request, 32000);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      return Response.json({ ok: false, error: 'Zadanie sa nepodarilo načítať.' }, { status });
    }
    const parsed = hustleTaskSchema.safeParse(input);
    if (!parsed.success || !isHustleWorkerMode(parsed.data.mode)) {
      return Response.json({ ok: false, error: 'Neplatné zadanie pre Hustle Worker.' }, { status: 400 });
    }
    return Response.json(await generateHustleOutput(env, parsed.data));
  }
};
