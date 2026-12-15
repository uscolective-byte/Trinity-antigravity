const templates = Object.freeze({
  'worker-readiness': Object.freeze(['review-worker-inventory', 'review-readiness-evidence']),
  'chat-quality': Object.freeze(['review-chat-cases', 'draft-quality-notes']),
  'hustle-draft': Object.freeze(['review-request-scope', 'outline-unsent-proposal']),
});
const categories = new Map([
  ['review-worker-inventory', 'review'],
  ['review-readiness-evidence', 'review'],
  ['review-chat-cases', 'review'],
  ['draft-quality-notes', 'draft'],
  ['review-request-scope', 'review'],
  ['outline-unsent-proposal', 'draft'],
]);
const exact = (input, keys) => input !== null && typeof input === 'object'
  && Object.getPrototypeOf(input) === Object.prototype
  && Reflect.ownKeys(input).length === keys.length
  && keys.every((key) => Object.hasOwn(input, key));
const isIntent = (intent) => typeof intent === 'string' && Object.hasOwn(templates, intent);

export function proposePlan(input) {
  if (!exact(input, ['intent', 'objective']) || !isIntent(input.intent)
      || typeof input.objective !== 'string' || input.objective.length > 600
      || !input.objective.trim()) {
    return { status: 'needs-clarification', executionAllowed: false };
  }
  return {
    version: 1,
    intent: input.intent,
    objective: input.objective.trim(),
    steps: templates[input.intent].map((kind) => ({ kind })),
  };
}

export function reviewPlan(plan) {
  const block = (reason) => ({ status: 'blocked', reason, executionAllowed: false });
  if (!exact(plan, ['version', 'intent', 'objective', 'steps']) || plan.version !== 1
      || !isIntent(plan.intent) || typeof plan.objective !== 'string'
      || plan.objective.length > 600 || !plan.objective.trim()
      || !Array.isArray(plan.steps)) return block('invalid-plan');
  const expected = templates[plan.intent];
  if (plan.steps.length !== expected.length) return block('unexpected-steps');
  for (const [index, kind] of expected.entries()) {
    const step = plan.steps[index];
    if (!exact(step, ['kind']) || step.kind !== kind || !categories.has(step.kind)) {
      return block('unexpected-steps');
    }
  }
  return {
    status: 'advisory-only',
    executionAllowed: false,
    objectiveReviewed: false,
    assessments: expected.map((kind) => ({ kind, category: categories.get(kind) })),
  };
}