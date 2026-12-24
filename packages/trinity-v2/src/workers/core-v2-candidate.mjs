import { codingDraftEnabled } from '../lib/chat-bounds.mjs';
import { handleCoreRequest } from '../lib/trinity-core-v2.mjs';
import inference from '../chat-inference.mjs';

const MAX_BYTES = 16384;
const root = '/internal/core-v2';
const response = (data, status, extra = {}) => Response.json(data, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra },
});
async function readJson(request) {
  const size = request.headers.get('content-length');
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > MAX_BYTES)) {
    return { error: 'body-too-large', status: 413 };
  }
  if (!request.body) return { error: 'invalid-json', status: 400 };
  const reader = request.body.getReader();
  try {
    let count = 0;
    let raw = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > MAX_BYTES) {
        reader.cancel().catch(() => {});
        return { error: 'body-too-large', status: 413 };
      }
      raw += decoder.decode(value, { stream: true });
    }
    return { value: JSON.parse(raw + decoder.decode()) };
  } catch {
    reader.cancel().catch(() => {});
    return { error: 'invalid-json', status: 400 };
  } finally { reader.releaseLock(); }
}
export default {
  async fetch(request, env) {
    // Requires an isolated Worker with no public URLs or routes.
    const path = new URL(request.url).pathname;
    if (path === root + '/health') {
      if (request.method !== 'GET') return response({ error: 'method-not-allowed' }, 405, { allow: 'GET' });
      return response({ component: 'trinity-core-v2', inferenceVerified: false, executionAvailable: false }, 200);
    }
    if (path !== root + '/request') return response({ error: 'not-found' }, 404);
    if (request.method !== 'POST') return response({ error: 'method-not-allowed' }, 405, { allow: 'POST' });
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return response({ error: 'unsupported-content-type' }, 415);
    }
    const input = await readJson(request);
    if (input.error) return response({ error: input.error }, input.status);
    const result = await handleCoreRequest(input.value, {
      codingDraft: codingDraftEnabled(env),
      chat: async (message, history) => {
        const internal = new Request('https://chat.internal/internal/chat', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(history.length ? { message, history } : { message }),
        });
        const outcome = await inference.fetch(internal, env);
        if (!outcome.ok) {
          const denied = await outcome.json().catch(() => null);
          if (denied?.error === 'unverified-action-claim') return { kind: 'blocked-action-claim' };
          const reason = ['inference-timeout','inference-unavailable','invalid-inference-output'].includes(denied?.error)
            ? denied.error : 'inference-unavailable';
          return { kind: 'chat-unavailable', reason };
        }
        return outcome.json();
      },
    });
    const status = result.status === 'chat-unavailable' ? 503
      : result.status === 'blocked-action-claim' ? 422
      : ['capabilities', 'foundation', 'lesson', 'generated-text', 'draft-plan'].includes(result.status) ? 200 : 400;
    return response(result, status);
  },
};