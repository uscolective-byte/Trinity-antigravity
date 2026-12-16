import { boundedBriefText, parseHustleBrief, hustleDraft } from './rebuild-hustle-brief.mjs';

// Fixed synthetic exercise: no customer data or external side effects.
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const headers = { 'cache-control': 'no-store' };
    if (url.pathname === '/internal/training/proposal' && !url.search && request.method === 'POST') {
      if (request.headers.get('content-type') !== 'application/json') {
        return Response.json({error:'unsupported-media-type'}, {status:415,headers});
      }
      const raw = await boundedBriefText(request);
      let brief;
      try { brief = parseHustleBrief(JSON.parse(raw)); } catch {}
      return brief
        ? Response.json(hustleDraft(brief), {headers})
        : Response.json({error:'invalid-brief'}, {status:400,headers});
    }
    if (url.pathname !== '/internal/training/miniweb' || url.search || request.method !== 'GET') {
      return Response.json({ error: 'not-found' }, { status: 404, headers });
    }
    return Response.json({
      kind: 'hustle-training-draft-v1',
      service: 'Servis bicyklov',
      fields: ['Meno', 'Telefón', 'Druh opravy'],
      days: ['Utorok', 'Štvrtok'],
      actionReceipts: [],
    }, { headers });
  },
};
