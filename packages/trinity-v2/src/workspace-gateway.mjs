import baseGateway from './gateway.mjs';

const targets = Object.freeze([
  ['health', 'HEALTH_SERVICE', 'https://health.internal/health'],
  ['chat', 'CHAT_INFERENCE_SERVICE', 'https://chat.internal/internal/health'],
  ['legacyChat', 'AI_INFERENCE_SERVICE', 'https://chat.internal/internal/health'],
]);

async function probe(binding, url) {
  if (typeof binding?.fetch !== 'function') return 'not-configured';
  const controller = new AbortController();
  let deadline;
  try {
    const timeout = new Promise((resolve) => {
      deadline = setTimeout(() => { controller.abort(); resolve(null); }, 1000);
    });
    const answer = await Promise.race([
      binding.fetch(new Request(url, { signal: controller.signal, method: 'GET' })),
      timeout,
    ]);
    if (answer?.body) answer.body.cancel().catch(() => {});
    return answer?.status === 204 ? 'reachable' : 'unavailable';
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(deadline);
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/ready/worker-bindings') {
      return baseGateway.fetch(request, env);
    }
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { allow: 'GET' } });
    }
    const dependencies = Object.fromEntries(await Promise.all(
      targets.map(async ([name, binding, url]) => [name, await probe(env?.[binding], url)]),
    ));
    const ok = Object.values(dependencies).every((status) => status === 'reachable');
    return Response.json({ scope: 'worker-connectivity', dependencies, inferenceVerified: false }, {
      status: ok ? 200 : 503, headers: { 'cache-control': 'no-store' },
    });
  },
};
