/**
 * Worker: trinity-chat-inference / margin-aware AI Router
 * Cluster: ai-governance-ops
 * Responsibility:
 * - Classifies task complexity into fast / balanced / deep tiers to protect SaaS margin.
 * - Executes real Cloudflare Workers AI (env.AI.run) for the fast tier with explicit failure reporting (no fabrication).
 * - Calculates input/output token estimates, creditsCharged, and estimatedCostMicroEur.
 * - Records usage in D1 via deductCreditsAndRecordUsage when env.DB is bound.
 */

import { deductCreditsAndRecordUsage } from '../lib/d1-commerce.mjs';
import { createWorker, WorkerDomainError } from '../lib/worker-runtime.mjs';

export const MODEL_PROFILES = Object.freeze({
  'workers-ai-fast': Object.freeze({
    key: 'workers-ai-fast',
    modelId: '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
    tier: 'fast',
    inputMicroEurPer1k: 15,
    outputMicroEurPer1k: 25,
    baseCredits: 1,
  }),
  'gemini-flash-balanced': Object.freeze({
    key: 'gemini-flash-balanced',
    modelId: 'gemini-2.5-flash',
    tier: 'balanced',
    inputMicroEurPer1k: 120,
    outputMicroEurPer1k: 450,
    baseCredits: 3,
  }),
  'claude-sonnet-deep': Object.freeze({
    key: 'claude-sonnet-deep',
    modelId: 'claude-sonnet-4-5',
    tier: 'deep',
    inputMicroEurPer1k: 2800,
    outputMicroEurPer1k: 14000,
    baseCredits: 12,
  }),
});

export function classifyTaskTier({ prompt = '', systemPrompt = '', preferredTier = 'auto' }) {
  if (preferredTier === 'fast' || preferredTier === 'balanced' || preferredTier === 'deep') {
    return preferredTier;
  }
  const combined = `${systemPrompt}\n${prompt}`.toLowerCase();
  const deepKeywords = [
    'architecture', 'consensus', 'audit', 'migration', 'state machine',
    'security', 'refactor', 'multi-agent',
  ];
  const balancedKeywords = [
    'analysis', 'design', 'script', 'sql', 'endpoint', 'schema', 'contract',
  ];
  if (combined.length > 2200 || deepKeywords.some((kw) => combined.includes(kw))) {
    return 'deep';
  }
  if (combined.length > 500 || balancedKeywords.some((kw) => combined.includes(kw))) {
    return 'balanced';
  }
  return 'fast';
}

export function selectModelProfile(tier, allowedModels = null) {
  const order = tier === 'deep'
    ? ['deep', 'balanced', 'fast']
    : tier === 'balanced'
      ? ['balanced', 'fast', 'deep']
      : ['fast', 'balanced', 'deep'];

  const profiles = Object.values(MODEL_PROFILES);
  const allowSet = Array.isArray(allowedModels) && allowedModels.length > 0
    ? new Set(allowedModels)
    : null;

  for (const candidateTier of order) {
    const match = profiles.find(
      (p) => p.tier === candidateTier && (!allowSet || allowSet.has(p.key) || allowSet.has(p.modelId)),
    );
    if (match) return match;
  }
  return MODEL_PROFILES['workers-ai-fast'];
}

export function estimateTokens(text) {
  return Math.max(1, Math.ceil(String(text || '').length / 4));
}

function extractAiText(raw) {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw && typeof raw === 'object') {
    if (typeof raw.response === 'string' && raw.response.trim()) return raw.response.trim();
    if (Array.isArray(raw.choices) && raw.choices.length > 0) {
      const first = raw.choices[0];
      if (typeof first?.message?.content === 'string' && first.message.content.trim()) {
        return first.message.content.trim();
      }
      if (typeof first?.text === 'string' && first.text.trim()) {
        return first.text.trim();
      }
    }
  }
  return null;
}

export async function runFastWorkersAi({ ai, modelId, prompt, systemPrompt = '', maxTokens = 512 }) {
  if (!ai || typeof ai.run !== 'function') {
    throw new WorkerDomainError('AI_BINDING_UNAVAILABLE', 'Cloudflare Workers AI binding is not configured.', 503);
  }
  const messages = [];
  if (systemPrompt.trim()) {
    messages.push({ role: 'system', content: systemPrompt.trim() });
  }
  messages.push({ role: 'user', content: prompt.trim() });

  const raw = await ai.run(modelId, { messages, max_tokens: Math.min(Math.max(Number(maxTokens) || 512, 32), 2048) });
  const text = extractAiText(raw);
  if (!text) {
    throw new WorkerDomainError('INVALID_AI_OUTPUT', 'Workers AI returned an empty or unexpected payload.', 502);
  }
  return { text, providerUsed: 'workers-ai' };
}

export default createWorker({
  name: 'trinity-chat-inference',
  cluster: 'ai-governance-ops',
  version: '2.0.0',
  checkHealth(env) {
    return typeof env?.AI?.run === 'function';
  },
  actions: {
    route_ai: {
      requiredScopes: ['ai:invoke'],
      mutating: false,
      async handler({ input, ctx, env }) {
        const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
        if (!prompt) {
          throw new WorkerDomainError('INVALID_PROMPT', 'Field "prompt" must be a non-empty string.', 400);
        }
        const systemPrompt = typeof input.systemPrompt === 'string' ? input.systemPrompt : '';
        const tier = classifyTaskTier({
          prompt,
          systemPrompt,
          preferredTier: input.preferredTier,
        });
        const profile = selectModelProfile(tier, input.allowedModels);
        const inputTokens = estimateTokens(`${systemPrompt}\n${prompt}`);

        let generatedText;
        let providerUsed;

        if (profile.tier === 'fast' || typeof env?.EXTERNAL_AI_PROVIDER?.generate !== 'function') {
          const fastResult = await runFastWorkersAi({
            ai: env?.AI,
            modelId: profile.modelId,
            prompt,
            systemPrompt,
            maxTokens: input.maxTokens,
          });
          generatedText = fastResult.text;
          providerUsed = fastResult.providerUsed;
        } else {
          const extResult = await env.EXTERNAL_AI_PROVIDER.generate({
            modelId: profile.modelId,
            tier: profile.tier,
            prompt,
            systemPrompt,
            maxTokens: input.maxTokens,
          });
          const text = extractAiText(extResult);
          if (!text) {
            throw new WorkerDomainError('INVALID_EXTERNAL_AI_OUTPUT', 'External AI provider returned empty output.', 502);
          }
          generatedText = text;
          providerUsed = 'external-provider';
        }

        const outputTokens = estimateTokens(generatedText);
        const estimatedCostMicroEur = Math.round(
          (inputTokens / 1000) * profile.inputMicroEurPer1k
          + (outputTokens / 1000) * profile.outputMicroEurPer1k,
        );
        const creditsCharged = Math.max(
          profile.baseCredits,
          Math.ceil((inputTokens + outputTokens) / 1000) * profile.baseCredits,
        );

        let billingReceipt = null;
        if (env?.DB && typeof env.DB.prepare === 'function') {
          const billingRes = await deductCreditsAndRecordUsage(env.DB, {
            tenantId: input.tenantId,
            subscriptionId: input.subscriptionId ?? null,
            traceId: ctx.traceId,
            callerId: ctx.callerId,
            productType: 'ai_assistant',
            modelUsed: profile.key,
            inputTokens,
            outputTokens,
            creditsToCharge: creditsCharged,
            estimatedCostMicroEur,
            nowMs: env.__NOW_MS,
          });
          if (!billingRes.ok) {
            throw new WorkerDomainError(
              billingRes.code || 'BILLING_BLOCKED',
              billingRes.message || 'Credit deduction blocked by quota or subscription state.',
              402,
              { remainingCredits: billingRes.remainingCredits },
            );
          }
          billingReceipt = billingRes;
        }

        return {
          kind: 'generated-text',
          text: generatedText,
          actionReceipts: [],
          tier: profile.tier,
          modelKey: profile.key,
          modelId: profile.modelId,
          providerUsed,
          billing: {
            inputTokens,
            outputTokens,
            creditsCharged: billingReceipt ? billingReceipt.creditsCharged : creditsCharged,
            estimatedCostMicroEur,
            usageId: billingReceipt?.usageId ?? null,
            remainingCredits: billingReceipt?.remainingCredits ?? null,
          },
        };
      },
    },
  },
});
