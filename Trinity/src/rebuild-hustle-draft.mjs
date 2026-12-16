// Fixed synthetic exercise: no customer data or external side effects.
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const headers = { 'cache-control': 'no-store' };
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
