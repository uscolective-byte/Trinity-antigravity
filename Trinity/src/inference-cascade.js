/**
 * @module TRINITY_INFERENCE_CASCADE
 * @description 3-stage AI inference cascade with pinned Ring 0 system prompt,
 * stateful Circuit Breaker, and SSE Leak Filter.
 */

import {
  sliceContextSafely,
  isCircuitOpen,
  recordCircuitFailure,
  recordCircuitSuccess,
  cleanOutput
} from '../services/chat-inference.js';

import {finalizeAgentResponse, TRUTH_POLICY} from './truth.js';

export const RING_0_SYSTEM_PROMPT =
  'You are Trinity — a sharp, perceptive, and natural personal AI assistant for the owner Ivan Sabo (Basterix, saboivan2008@gmail.com) on version 12.0. Respond attentively to mood and conversational context without stiff support phrases, and always adhere strictly to verified truth. Always reply to the user in natural, idiomatic Slovak (using feminine grammatical gender for Trinity and informal \'tykanie\' when addressing Ivan / Basterix), unless the user explicitly writes in or requests another language.';

export const CASCADE_MODELS = [
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b',
  '@cf/meta/llama-3.1-8b-instruct-fp8-fast'
];

function wrapTextAsSseStream(text) {
  const enc = new TextEncoder();
  const cleaned = cleanOutput(String(text || ''));
  const safeText = finalizeAgentResponse({text:cleaned,tool_log:[]},'sk').text;
  return new ReadableStream({
    start(controller) {
      controller.enqueue(enc.encode(`data: ${JSON.stringify({ response: safeText })}\n\n`));
      controller.enqueue(enc.encode('data: [DONE]\n\n'));
      controller.close();
    }
  });
}

async function readInferenceJson(response) {
  const maxBytes = 128 * 1024;
  if (!response.body || Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel();
    throw new Error('Inference response is oversized or missing.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let bytes = 0, text = '';
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error('Inference response is oversized.');
      text += decoder.decode(value,{stream:true});
    }
  } finally {
    try { await reader.cancel(); } catch {}
    reader.releaseLock();
  }
}

export async function executeInferenceCascade(messages = [], env = {}) {
  const normalizedMessages = Array.isArray(messages) && messages.length > 0
    ? messages.map((m) => ({
        role: m?.role || 'user',
        content: String(m?.content ?? '')
      }))
    : [{ role: 'user', content: 'Ahoj Trinity' }];

  const withPinnedSystem = [
    { role:'system', content:RING_0_SYSTEM_PROMPT+'\n'+TRUTH_POLICY },
    ...normalizedMessages.filter(message=>message.role==='user'||message.role==='assistant')
  ];

  const slicedMessages = sliceContextSafely(withPinnedSystem, 40000, 12);

  // If AI_INFERENCE_SERVICE / CHAT_INFERENCE_SERVICE is bound and env.AI is not directly available
  const serviceBinding = env?.AI_INFERENCE_SERVICE || env?.CHAT_INFERENCE_SERVICE;
  if (!env?.AI && serviceBinding && typeof serviceBinding.fetch === 'function') {
    try {
      const res = await serviceBinding.fetch(
        new Request('https://inference.internal/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: slicedMessages, stream: false }),
          signal: AbortSignal.timeout(15000)
        })
      );
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const result = await readInferenceJson(res);
        if (result?.success === true && !result.error && typeof result.response === 'string' && cleanOutput(result.response).trim()) {
          return wrapTextAsSseStream(result.response);
        }
      } else {
        await res.body?.cancel();
      }
    } catch {
      // An unavailable upstream is reported by the terminal fallback below.
    }
  }

  if (env?.AI && typeof env.AI.run === 'function') {
    for (const model of CASCADE_MODELS) {
      if (await isCircuitOpen(env, model)) {
        continue;
      }
      try {
        const result = await env.AI.run(model, {
          messages: slicedMessages,
          max_tokens: 1200,
          temperature: 0.65,
          stream: false
        });
        if (result && typeof result.getReader === 'function') {
          await result.cancel();
          throw new Error('Batch inference returned an unexpected stream.');
        }
        if (typeof result?.response === 'string' && cleanOutput(result.response).trim()) {
          await recordCircuitSuccess(env, model);
          return wrapTextAsSseStream(result.response);
        }
        throw new Error('Model did not return usable text or a stream');
      } catch {
        await recordCircuitFailure(env, model);
      }
    }
  }

  return wrapTextAsSseStream('Modelová služba je momentálne nedostupná. Trinity nezískala odpoveď modelu.');
}
