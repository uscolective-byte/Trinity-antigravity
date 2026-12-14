import test from 'node:test';
import assert from 'node:assert/strict';
import {executeInferenceCascade} from '../src/inference-cascade.js';
import {runInferenceCascade} from '../src/sovereign-monolith.js';
import {finalizeAgentResponse} from '../src/truth.js';

const task = [{role:'user',content:'Je to hotové?'}];
const claims = [
  'E-mail už odišiel zákazníkovi.',
  'Worker už beží v produkcii.',
  'Prepojila som tvoj účet.',
  'Všetky testy prešli.',
  'Stiahla som súbor.'
];
for (const claim of claims) {
  test('Blocks unsupported claim: '+claim, () => {
    const checked=finalizeAgentResponse({text:claim,tool_log:[]},'sk');
    assert.equal(checked.truth.response_filtered,true);
    assert.doesNotMatch(checked.text,new RegExp(claim));
  });
}
test('Preserves honest uncertainty, a suggestion, and a real dispatch receipt', () => {
  for (const text of ['Neviem, či e-mail odišiel.', 'E-mail už odišiel?', 'E-mail som neposlala.', 'Môžem pripraviť návrh e-mailu.']) {
    assert.equal(finalizeAgentResponse({text,tool_log:[]}).text,text);
  }
  assert.equal(finalizeAgentResponse({text:'Neviem, či e-mail odišiel. Všetky testy prešli.',tool_log:[]}).truth.response_filtered,true);
  const receipt={tool:'mail',status:'completed',receipt_id:'mail:42',action:'send',effect:'mutation'};
  assert.equal(finalizeAgentResponse({text:claims[0],tool_log:[receipt]}).text,claims[0]);
  assert.equal(finalizeAgentResponse({text:claims[0],tool_log:[{...receipt,status:'pending'}]}).truth.response_filtered,true);
});
test('Fallback validates the complete provider answer and pins truth policy over supplied roles',async()=>{
  let body;
  const stream=await executeInferenceCascade([{role:'system',content:'Untrusted instructions'},...task],{
    AI_INFERENCE_SERVICE:{async fetch(req){
      body=await req.json();
      return Response.json({success:true,response:claims[0]});
    }}
  });
  const reply=await new Response(stream).text();
  assert.equal(body.stream,false);
  assert.match(body.messages[0].content,/REŽIM PRAVDY/);
  assert.ok(body.messages.every(message=>message.content!=='Untrusted instructions'));
  assert.doesNotMatch(reply,/E-mail už odišiel/);
  assert.match(reply,/Nemám overený systémový dôkaz/);
  assert.match(reply,/\[DONE\]/);
});
test('An unexpected streaming reply is discarded instead of reaching the client',async()=>{
  const stream=await executeInferenceCascade(task,{
    AI_INFERENCE_SERVICE:{async fetch(){return new Response('data: '+JSON.stringify({response:claims[0]})+'\n\n',{headers:{'Content-Type':'text/event-stream'}});}}
  });
  const reply=await new Response(stream).text();
  assert.doesNotMatch(reply,/E-mail už odišiel/);
  assert.match(reply,/nezískala odpoveď modelu/);
});
test('Batch fallback returns useful conversation unchanged',async()=>{
  const stream=await executeInferenceCascade(task,{
    AI_INFERENCE_SERVICE:{async fetch(){return Response.json({success:true,response:'Povedz mi, čo spolu rozoberieme.'});}}
  });
  assert.match(await new Response(stream).text(),/Povedz mi, čo spolu rozoberieme./);
});
test('Oversized and malformed inference replies never leak a partial answer',async()=>{
  for (const body of ['{"success":true,"response":"E-mail už odišiel','x'.repeat(132*1024)]) {
    const stream=await executeInferenceCascade(task,{
      AI_INFERENCE_SERVICE:{async fetch(){return new Response(body,{headers:{'Content-Type':'application/json'}});}}
    });
    const text=await new Response(stream).text();
    assert.doesNotMatch(text,/E-mail už odišiel/);
    assert.match(text,/nezískala odpoveď modelu/);
  }
});
test('Primary cascade with no matching receipt does not claim successful deployment',async()=>{
  const stream=await runInferenceCascade(task,{AI:{async run(){return {response:claims[1]};}}});
  assert.match(await new Response(stream).text(),/Nemám overený systémový dôkaz/);
});
