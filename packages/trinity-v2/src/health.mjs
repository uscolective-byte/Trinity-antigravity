export default {
  fetch(request) {
    if (new URL(request.url).pathname !== '/health') {
      return new Response(null, { status: 404 });
    }
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { allow: 'GET' } });
    }
    return new Response(null, { status: 204 });
  },
};
