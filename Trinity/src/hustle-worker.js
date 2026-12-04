import { generateHustleOutput, hustleTaskSchema, isHustleWorkerMode } from './linkedin-hustle.js';
import { HttpError, readJSON } from './security.js';
import { callPrivateHustleJson } from './hustle-service-client.js';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/health' && request.method === 'GET') {
      let scoutReachable = false;
      try {
        if (env?.HUSTLE_SCOUT?.fetch) {
          const response = await callPrivateHustleJson(env.HUSTLE_SCOUT, '/health', { origin: 'https://scout.internal', timeoutMs: 3000 });
          if (response.ok) {
            const body = response.body;
            scoutReachable = body?.ok === true && body?.service === 'trinity-hustle-scout';
          }
        }
      } catch { /* Missing or failing binding remains unverified. */ }
      return Response.json({ ok: true, service: 'trinity-hustle', scout_reachable: scoutReachable, ai_configured: typeof env?.AI?.run === 'function', ai_inference_verified: false });
    }
    if (path === '/discover' && request.method === 'POST') {
      if (!env.HUSTLE_SCOUT?.fetch) return Response.json({ ok: false, error: 'HUSTLE_SCOUT binding missing.' }, { status: 503 });
      try {
        const payload = await readJSON(request, 2000);
        const result = await callPrivateHustleJson(env.HUSTLE_SCOUT, '/discover', { origin: 'https://scout.internal', method: 'POST', payload, timeoutMs: 16000 });
        if (!result.ok) return Response.json({ ok: false, error: 'Scout request failed.' }, { status: result.status === 400 ? 400 : 503 });
        if (result.body?.ok !== true || !Array.isArray(result.body.businesses)) return Response.json({ ok: false, error: 'Invalid Scout response.' }, { status: 503 });
        return Response.json(result.body);
      } catch (error) {
        return Response.json({ ok: false, error: 'Scout request unavailable.' }, { status: error instanceof HttpError ? error.status : 503 });
      }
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
