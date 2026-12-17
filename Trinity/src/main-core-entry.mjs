import existingWorker from './index.js';
import portal from './index.rebuild.js';
import { forwardProductionCore, serveMainWorkerChat } from './main-core-routing.mjs';

export * from './index.js';
export default {
  ...existingWorker,
  async fetch(request, env, ctx) {
    const forwarded = await serveMainWorkerChat(request, env, ctx, portal) ?? await forwardProductionCore(request, env);
    if (!forwarded) return existingWorker.fetch(request, env, ctx);
    const response = new Response(forwarded.body, forwarded);
    response.headers.set('x-trinity-gateway', 'trinity');
    return response;
  },
};
