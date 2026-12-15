const json = (body, status) => Response.json(body, {
  status, headers: { 'cache-control': 'no-store' },
});
const unavailable = () => json({ status: 'unavailable', scope: 'health-service' }, 503);

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/health') {
      return json({ status: 'not-found' }, 404);
    }
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { allow: 'GET' } });
    }
    if (typeof env?.HEALTH_SERVICE?.fetch !== 'function') return unavailable();

    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => { controller.abort(); resolve(null); }, 1000);
      });
      const downstream = await Promise.race([
        env.HEALTH_SERVICE.fetch(new Request('https://health.internal/health', {
          method: 'GET', signal: controller.signal,
        })),
        timeout,
      ]);
      if (downstream?.body) downstream.body.cancel().catch(() => {});
      return downstream?.status === 204
        ? json({ status: 'ok', scope: 'health-service' }, 200)
        : unavailable();
    } catch {
      return unavailable();
    } finally {
      clearTimeout(timer);
    }
  },
};
