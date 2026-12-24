import { chatBounds } from './chat-bounds.mjs';
import { proposePlan, reviewPlan } from './advisory-planner.mjs';

import { describeFoundation, getLesson, normalizeTrainingHistory } from './foundation.mjs';

const caps = Object.freeze(['chat', 'plan-preview', 'capabilities', 'foundation', 'lesson']);
const owns = (object, key) => Object.hasOwn(object, key);
const exact = (input, keys) => input !== null && typeof input === 'object'
  && Object.getPrototypeOf(input) === Object.prototype
  && Reflect.ownKeys(input).length === keys.length
  && keys.every((key) => owns(input, key));
const respond = (status, data = {}) => ({ status, ...data, actionReceipts: [] });
const validMessage = (message) => typeof message === 'string'
  && message.length <= 4000 && message.trim().length > 0;

// Internal domain entry point. No public route, credentials, or execution interface.
export async function handleCoreRequest(input, { chat, codingDraft = false } = {}) {
  if (!input || typeof input !== 'object' || !owns(input, 'kind')) return respond('invalid-request');
  switch (input.kind) {
    case 'capabilities':
      if (!exact(input, ['kind'])) return respond('invalid-request');
      return respond('capabilities', { supported: [...caps], executionAvailable: false });
    case 'plan-preview': {
      if (!exact(input, ['kind', 'intent', 'objective'])) return respond('invalid-request');
      const plan = proposePlan({ intent: input.intent, objective: input.objective });
      if (plan.status === 'needs-clarification') return respond('needs-clarification');
      const review = reviewPlan(plan);
      if (review.status !== 'advisory-only') return respond('plan-blocked');
      return respond('draft-plan', { steps: plan.steps, review });
    }
    case 'foundation':
      if (!exact(input, ['kind'])) return respond('invalid-request');
      return respond('foundation', { profile: describeFoundation() });
    case 'lesson': {
      if (!exact(input, ['kind', 'id'])) return respond('invalid-request');
      const lesson = getLesson(input.id);
      if (!lesson) return respond('lesson-not-found');
      return respond('lesson', { lesson: { id: input.id, ...lesson }, trainingOnly: true });
    }
    case 'chat': {
      if (!(exact(input, ['kind', 'message']) || exact(input, ['kind', 'message', 'history']))
        || !validMessage(input.message)) return respond('invalid-request');
      const history = normalizeTrainingHistory(input.history);
      if (!history) return respond('invalid-request');
      if (typeof chat !== 'function') return respond('chat-unavailable');
      try {
        const result = await chat(input.message.trim(), history);
        if (result?.kind === 'blocked-action-claim') return respond('blocked-action-claim');
        if (result?.kind === 'chat-unavailable') {
          const reason = ['inference-timeout','inference-unavailable','invalid-inference-output'].includes(result.reason)
            ? result.reason : 'inference-unavailable';
          return respond('chat-unavailable', { reason });
        }
        if (result?.kind !== 'generated-text' || typeof result.text !== 'string'
          || !result.text.trim() || result.text.length > chatBounds(codingDraft).maxAnswerLength) return respond('chat-unavailable');
        return respond('generated-text', { text: result.text.trim(), verifiedAction: false });
      } catch {
        return respond('chat-unavailable');
      }
    }
    default:
      return respond('unsupported-request');
  }
}