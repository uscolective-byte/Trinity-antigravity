import test from 'node:test';
import assert from 'node:assert/strict';
import {buildConversationalPrompt} from '../src/cognition.js';
import {reasoningGuide} from '../src/reasoning-guide.js';

test('reasoning and communication guidance survives locale and memory changes',()=>{
  for(const language of ['sk','auto','en']){
    const prompt=buildConversationalPrompt({language,memoryNotes:[{key:'topic',value:'physics'}]});
    assert.equal(prompt.split(reasoningGuide).length,2);
    for(const rule of ['Never diagnose','Do not claim subjective consciousness','counterexample',
      'permission to act','substitution','dimensions','falsifiable','speech transcription']){
      assert.ok(prompt.includes(rule),rule);
    }
  }
});
