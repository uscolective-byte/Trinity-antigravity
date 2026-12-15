import inference from './chat-inference.mjs';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/internal/health') {
      return inference.fetch(request, env);
    }
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { allow: 'GET' } });
    }
    // A liveness response does not imply a verified model call.
    return new Response(null, { status: 204 });
  },
};
