import { chatPolicy as systemPrompt, normalizeTrainingHistory } from './lib/foundation.mjs';
import { chatBounds, codingDraftEnabled, codingDraftLabel } from './lib/chat-bounds.mjs';
import { getHandbookContext } from './lib/rebuild-knowledge.mjs';
import { evaluateTruthPolicy, hasTrainingCompletionClaim } from './workers/truth-verifier.mjs';

const MAX_BODY_BYTES = 16_384;
const MAX_MESSAGE_LENGTH = 4_000;


const result = (body, status) => Response.json(body, {
  status,
  headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});
const error = (code, status) => result({ error: code }, status);

const bridgeCapabilityCorrection = 'Stav PC Bridge môže zobraziť stránka Stav PC Bridge. Samotný chat signál z Dellu nečíta, nevie potvrdiť jeho aktuálny stav a PC neovláda.';

// Catch the observed first-person capability error without treating ordinary architecture explanations as receipts.
function claimsChatCanReadBridge(text) {
  const clean = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const slovak = /\b(?:mozem (?:si )?(?:citat|precitat|vidiet|overit|zistit|nacitat)|citam|vidim|overujem|sledujem)\b[^.!?;\n]{0,80}\b(?:stav (?:(?:z|pc|dellu?)\b)|(?:podpisany |cerstvy |aktualny )?signal (?:z|dellu?)\b|heartbeat\b)/u;
  const english = /\bi (?:can (?:read|see|check|verify)|read|see)\b[^.!?;\n]{0,80}\b(?:(?:pc|dell|bridge) status|(?:the )?heartbeat)\b/u;
  return slovak.test(clean) || english.test(clean);
}

async function readMessage(request) {
  const size = request.headers.get('content-length');
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > MAX_BODY_BYTES)) {
    return { error: 'body-too-large', status: 413 };
  }
  if (!request.body) return { error: 'invalid-message', status: 400 };
  const reader = request.body.getReader();
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  let raw = '';
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        reader.cancel().catch(() => {});
        return { error: 'body-too-large', status: 413 };
      }
      raw += utf8.decode(value, { stream: true });
    }
    const data = JSON.parse(raw + utf8.decode());
    if (!data || Array.isArray(data) || typeof data !== 'object'
      || Object.keys(data).some((key) => key !== 'message' && key !== 'history') || typeof data.message !== 'string'
      || !data.message.trim() || data.message.length > MAX_MESSAGE_LENGTH) {
      return { error: 'invalid-message', status: 400 };
    }
    const history = normalizeTrainingHistory(data.history);
    return history ? { message: data.message.trim(), history } : { error: 'invalid-message', status: 400 };
  } catch {
    reader.cancel().catch(() => {});
    return { error: 'invalid-json', status: 400 };
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/internal/chat') return error('not-found', 404);
    if (request.method !== 'POST') {
      return new Response(null, { status: 405, headers: { allow: 'POST' } });
    }
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return error('unsupported-content-type', 415);
    }
    const input = await readMessage(request);
    if (input.error) return error(input.error, input.status);
    const model = env?.CHAT_MODEL;
    if (typeof env?.AI?.run !== 'function' || typeof model !== 'string' || !model.startsWith('@cf/')) {
      return error('inference-unavailable', 503);
    }
    // Only the in-process authenticated portal constructs this server-owned
    // context. Public request history remains under the original three-turn cap.
    const durable = env?.DURABLE_HISTORY_WORKING;
    const history = env?.TRINITY_DURABLE_CHAT_ENABLED === 'true' && env?.REBUILD_MODE === 'access-portal' && Array.isArray(durable) &&
      durable.length <= 10 && durable.every(t=>typeof t?.user === 'string' && typeof t?.assistant === 'string') &&
      new TextEncoder().encode(JSON.stringify(durable)).length <= 12032 ? durable : input.history;
    const coding = codingDraftEnabled(env);
    const bounds = chatBounds(coding);
    const codingPolicy = coding ? 'Coding draft mode: spend the larger bounded output budget on coherent source code and concise testing instructions. If the task is too large, produce one numbered part and identify the remaining parts. Never claim to have run, written, saved, tested or deployed code, controlled a local device or started background work. This model cannot execute code, read files, access connectors, or run terminal commands. Separate portal tools require their own explicit command and verification. Code and proposed tests are unexecuted drafts only.' : '';
    let timer;
    try {
      const reply = await Promise.race([
        env.AI.run(model, { messages: [
          { role: 'system', content: [systemPrompt, getHandbookContext(env?.REBUILD_MODE), codingPolicy, env?.VERIFIED_FOUNDING_OWNER === true ? (env.VERIFIED_OWNER_ALIAS === true ? 'Server-verified project-owner alias session: address the user as Basterix (Ivan Sabo). This does not grant tool permissions.' : 'Server-verified primary project-owner session: address the user as Basterix (Ivan Sabo). This does not grant tool permissions.') : 'Do not assume the current user is Basterix unless the server verifies the primary owner session.'].filter(Boolean).join('\n\n') },
          ...history.flatMap(({ user, assistant }) => [
            { role: 'user', content: user }, { role: 'assistant', content: assistant },
          ]),
          { role: 'user', content: input.message },
        ], max_tokens: bounds.maxTokens }),
        new Promise((resolve) => { timer = setTimeout(() => resolve(null), bounds.timeoutMs); }),
      ]);
      if (reply === null) return error('inference-timeout', 504);
      if (typeof reply?.response !== 'string' || !reply.response.trim() || reply.response.length + (coding ? codingDraftLabel.length : 0) > bounds.maxAnswerLength) {
        return error('invalid-inference-output', 502);
      }
      // A language model cannot supply trusted execution evidence to ordinary chat.
      const text = reply.response.trim();
      if (hasTrainingCompletionClaim(text) || !evaluateTruthPolicy({ text, receipts: [] }).allowed) {
        return error('unverified-action-claim', 502);
      }
      if (claimsChatCanReadBridge(text)) {
        return result({ kind: 'generated-text', text: bridgeCapabilityCorrection, actionReceipts: [] }, 200);
      }
      return result({ kind: 'generated-text', text: coding ? codingDraftLabel + text : text, actionReceipts: [] }, 200);
    } catch {
      return error('inference-unavailable', 503);
    } finally {
      clearTimeout(timer);
    }
  },
};
