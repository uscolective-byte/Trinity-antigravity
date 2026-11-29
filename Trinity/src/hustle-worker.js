import { generateHustleOutput, hustleTaskSchema, isHustleWorkerMode } from './linkedin-hustle.js';
import { HttpError, readJSON } from './security.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/run') {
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
