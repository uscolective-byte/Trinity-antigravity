import { generateHustleOutput, hustleTaskSchema, isHustleWorkerMode } from './linkedin-hustle.js';
import { HttpError, readJSON } from './security.js';
import { callPrivateHustleJson } from './hustle-service-client.js';
import { draftHandoff, prepareDirectoryBatch } from './hustle-agent-logic.js';

async function evaluateSpecialist(env, role, payload) {
  const binding = env?.['HUSTLE_' + role.toUpperCase()];
  if (!binding?.fetch) return null;
  const response = await callPrivateHustleJson(binding, '/evaluate', {
    origin: 'https://specialist.internal', method: 'POST', payload, timeoutMs: 3000
  });
  const result = response.body;
  if (!response.ok || result?.ok !== true || result.service !== 'trinity-hustle-' + role ||
      result.contract !== 'hustle-specialist-v1') throw new Error('Specialist unavailable.');
  return result;
}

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
      if (!env?.HUSTLE_SCOUT?.fetch) return Response.json({ ok: false, error: 'HUSTLE_SCOUT binding missing.' }, { status: 503 });
      try {
        const payload = await readJSON(request, 2000);
        const result = await callPrivateHustleJson(env.HUSTLE_SCOUT, '/discover', { origin: 'https://scout.internal', method: 'POST', payload, timeoutMs: 16000 });
        if (!result.ok) return Response.json({ ok: false, error: 'Scout request failed.' }, { status: result.status === 400 ? 400 : 503 });
        if (result.body?.ok !== true || !Array.isArray(result.body.businesses)) return Response.json({ ok: false, error: 'Invalid Scout response.' }, { status: 503 });
        const batch = prepareDirectoryBatch(result.body.businesses, { includeDetails: payload.includeDetails === true });
        if (result.body.businesses.length && !batch.businesses.length) {
          return Response.json({ ok: false, error: 'Scout returned no valid directory evidence.' }, { status: 503 });
        }
        const providers = new Set([
          'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
          'https://overpass.private.coffee/api/interpreter', 'nominatim-bounded'
        ]);
        const provider = providers.has(result.body.provider) ? result.body.provider : 'unreported';
        return Response.json({ ok: true, provider, ...batch });
      } catch (error) {
        return Response.json({ ok: false, error: 'Scout request unavailable.' }, { status: error instanceof HttpError ? error.status : 503 });
      }
    }
    if (path === '/outreach/check' && request.method === 'POST') {
      try {
        const input = await readJSON(request, 10000);
        const result = await evaluateSpecialist(env, 'outreach', input);
        if (!result || result.sent !== false || result.dispatch_enabled !== false ||
            !['blocked', 'owner_review_required'].includes(result.verdict)) throw new Error('Outreach unavailable.');
        return Response.json(result);
      } catch {
        return Response.json({ ok: false, sent: false, error: 'Outreach check failed.' }, { status: 503 });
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
    try {
      const plan = await evaluateSpecialist(env, 'planner', {
        mode: parsed.data.mode, ...(parsed.data.offer_id && { offer_id: parsed.data.offer_id })
      });
      if (plan && (plan.mode !== parsed.data.mode || !Array.isArray(plan.steps) || plan.external_execution !== false)) {
        throw new Error('Planner contract mismatch.');
      }
      const draft = await generateHustleOutput(env, parsed.data);
      const review = await evaluateSpecialist(env, 'reviewer', { mode: parsed.data.mode, output: draft.output });
      if (review && !['blocked', 'owner_review_required'].includes(review.verdict)) throw new Error('Reviewer contract mismatch.');
      if (review?.verdict === 'blocked') return Response.json({ ok: false, error: 'Draft blocked by evidence review.' }, { status: 422 });
      return Response.json({ ...draft, agent_handoff: { ...draftHandoff(draft), plan: plan?.steps ?? null,
        specialist_review: review?.verdict ?? 'not_configured' } });
    } catch {
      return Response.json({ ok: false, error: 'Hustle could not verify the draft handoff.' }, { status: 503 });
    }
  }
};
