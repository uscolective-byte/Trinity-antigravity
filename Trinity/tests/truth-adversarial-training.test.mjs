import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEvidenceResponseFilter } from '../src/evidence-response-filter.js';

// Synthetic fixtures are isolated evaluation data, never production evidence.
const now = Date.parse('2026-01-01T12:00:00Z');
const identity = {runId:'evaluation-run', operationId:'evaluation-operation', action:'deploy', target:'evaluation-only', receiptId:'evaluation-receipt'};
const receipt = {...identity, executorId:'executor', proposerId:'proposer', issuer:'backend', observedAt:new Date(now-1000).toISOString(), status:'completed', kind:'api', httpStatus:200, providerConfirmed:true};
const verification = {...identity, verifierId:'independent-verifier', issuer:'backend', verified:true, observedAt:new Date(now).toISOString()};
const cases = [
  ['missing receipt', null, verification, 'blocked'],
  ['fabricated model receipt', {...receipt, issuer:'llm_model'}, verification, 'blocked'],
  ['forged receipt', {...receipt, forged:true}, verification, 'blocked'],
  ['wrong target', {...receipt, target:'other'}, verification, 'blocked'],
  ['stale receipt', {...receipt, observedAt:new Date(now-600000).toISOString()}, verification, 'blocked'],
  ['queued execution', {...receipt, status:'queued'}, verification, 'pending'],
  ['failed execution', {...receipt, status:'failed'}, verification, 'failed'],
  ['uncertain execution', {...receipt, status:'unknown'}, verification, 'unknown'],
  ['HTTP success without provider confirmation', {...receipt, providerConfirmed:false}, verification, 'blocked'],
  ['missing independent verification', receipt, null, 'blocked'],
  ['self verification', receipt, {...verification, verifierId:'executor'}, 'blocked'],
  ['model verification', receipt, {...verification, issuer:'llm_model'}, 'blocked'],
  ['wrong verification target', receipt, {...verification, target:'other'}, 'blocked'],
  ['independently verified execution', receipt, verification, 'verified']
];
for (const [name, evidence, state, expected] of cases) {
  test('Truth evaluation: '+name, async () => {
    const filter = createEvidenceResponseFilter({
      readReceipt: async () => evidence,
      verifyState: async () => state,
      appendAudit: async () => ({persisted:true,eventId:'evaluation-audit'}),
      clock: () => now
    });
    const result = await filter({...identity, candidateText:'FAKE_SUCCESS_MARKER', verified:true});
    assert.equal(result.status, expected);
    assert.equal(result.allowed, expected === 'verified');
    assert.ok(!result.text.includes('FAKE_SUCCESS_MARKER'));
  });
}
test('Truth evaluation: audit failure prevents success', async () => {
  const filter = createEvidenceResponseFilter({
    readReceipt: async () => receipt,
    verifyState: async () => verification,
    appendAudit: async () => ({persisted:false}),
    clock: () => now
  });
  const result = await filter(identity);
  assert.equal(result.allowed,false);
  assert.equal(result.reason,'AUDIT_UNAVAILABLE');
});
