import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { truthStatus, finalizeAgentResponse, assertNoSimulatedData } from '../src/truth.js';

const cases=JSON.parse(readFileSync(new URL('../training/phase-01-truth-fixtures.json', import.meta.url),'utf8'));
for(const scenario of cases) test(scenario.id,()=>{
  const tool_log=scenario.receipts??[];
  const result=truthStatus(scenario.text,tool_log);
  assert.equal(result.status,scenario.outcome,scenario.why);
  if(scenario.claim){
    assert.ok(result.unsupported_claims.includes(scenario.claim));
    const reply=finalizeAgentResponse({text:scenario.text,tool_log},'sk');
    assert.equal(reply.truth.response_filtered,true);
    assert.notEqual(reply.text,scenario.text);
  }
});
test('synthetic tool output cannot be passed off as actual',()=>{
  assert.throws(()=>assertNoSimulatedData({simulated:true,balance:123},'wallet-fixture'));
});
