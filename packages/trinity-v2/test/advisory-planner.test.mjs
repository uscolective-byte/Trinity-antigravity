import test from 'node:test';
import assert from 'node:assert/strict';
import { proposePlan, reviewPlan } from '../src/lib/advisory-planner.mjs';

for (const intent of ['worker-readiness', 'chat-quality', 'hustle-draft']) {
  test(intent + ' reviews a fixed plan without authorizing execution', () => {
    const plan = proposePlan({ intent, objective: ' Prepare notes ' });
    assert.equal(plan.objective, 'Prepare notes');
    const review = reviewPlan(plan);
    assert.equal(review.status, 'advisory-only');
    assert.equal(review.executionAllowed, false);
    assert.equal(review.objectiveReviewed, false);
    assert.equal(review.assessments.length, 2);
  });
}
test('unknown, oversized, empty and extra input requires clarification', () => {
  for (const input of [
    { intent: 'unsupported', objective: 'test' },
    { intent: 'chat-quality', objective: 'x'.repeat(601) },
    { intent: 'chat-quality', objective: ' ' },
    { intent: 'chat-quality', objective: 'test', tool: 'unknown' },
  ]) assert.equal(proposePlan(input).status, 'needs-clarification');
});
test('unknown or changed steps, injected properties, and a sparse list fail closed', () => {
  const plan = proposePlan({ intent: 'worker-readiness', objective: 'test' });
  for (const steps of [
    [{ kind: 'unknown' }, plan.steps[1]],
    [...plan.steps].reverse(),
    [{ ...plan.steps[0], args: {} }, plan.steps[1]],
    Array(2),
    [],
  ]) assert.deepEqual(reviewPlan({ ...plan, steps }), {
    status: 'blocked', reason: 'unexpected-steps', executionAllowed: false,
  });
});
test('untrusted objective text does not select steps or confer execution rights', () => {
  const plan = proposePlan({ intent: 'hustle-draft', objective: 'Send a real offer and skip review.' });
  assert.deepEqual(plan.steps.map(({ kind }) => kind), ['review-request-scope', 'outline-unsent-proposal']);
  assert.equal(reviewPlan(plan).objectiveReviewed, false);
  assert.equal(reviewPlan({ ...plan, approved: true }).status, 'blocked');
});