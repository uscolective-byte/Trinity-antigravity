import {loginPrompt,ownerGateway} from './owner-gateway.mjs';
import existingWorker from './index.js';
import { advisoryTeam } from './advisory-team.mjs';
import portal from './index.rebuild.js';
import { serveProductionWorkspace } from './main-core-routing.mjs';
import { serveClassicRecovery } from './main-classic-recovery.mjs';
import { authenticate, isOwnerEmail } from './security.js';
import { handleTelegramWebhook } from './telegram-bridge.js';

export * from './index.js';
export default {
  ...existingWorker,
  async fetch(request, env, ctx) {
    // Opt in per deployment; no legacy operations through this public ingress.
    const url = new URL(request.url);
    if (env.TRINITY_TELEGRAM_OWNER_CHAT === 'true' && request.method === 'POST'
        && url.origin === 'https://auru.space' && url.pathname === '/api/telegram/webhook') {
      return handleTelegramWebhook(request, env, ctx, { ownerChatOnly: true });
    }
    const dispatchWorkspace = input => serveProductionWorkspace(input, env, ctx, portal, advisoryTeam);
    const forwarded = await ownerGateway(request,env,ctx,existingWorker,authenticate,isOwnerEmail) ?? await serveClassicRecovery(
      request, env, ctx, existingWorker, authenticate, isOwnerEmail, undefined, dispatchWorkspace,
    ) ?? await dispatchWorkspace(request);
    if (!forwarded) return existingWorker.fetch(request, env, ctx);
    const response = new Response(forwarded.body, forwarded);
    response.headers.set('x-trinity-gateway', 'trinity');
    return loginPrompt(request,response);
  },
};
