import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {chatBounds, codingDraftLabel} from '../../packages/trinity-v2/src/lib/chat-bounds.mjs';

const origin='https://auru.space';
const owner='owner@example.invalid';
const other='additional@example.invalid';
const ctx=email=>({access:{aud:'fixture-aud',getIdentity:async()=>({email})}});
const send=(message,run,{email=owner, path='/api/workspace/chat',requestOrigin=origin,extra={}}={})=>
  serveProductionWorkspace(new Request(origin+path,{
    method:'POST',headers:{origin:requestOrigin,'content-type':'application/json'},
    body:JSON.stringify({message,...extra}),
  }),{
    TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:owner,ACCESS_ADDITIONAL_OWNERS:other,
    ACCESS_AUDIENCE:'fixture-aud',CHAT_MODEL:'@cf/test/model',AI:{run},
  },email?ctx(email):{},portal);

test('verified owner gets bounded longer generated code through workspace endpoint, not execution',async()=>{
  let captured;
  const source='// Sample fixture only\n'+('const n = 1;\n'.repeat(700));
  assert.ok(source.length>8000);
  const response=await send('/coding Write a quote calculator',async(model,input)=>{
    captured={model,input};return {response:source};
  });
  assert.equal(response.status,200);
  assert.equal(captured.input.max_tokens,2048);
  assert.equal(captured.input.messages.at(-1).content,'Write a quote calculator');
  assert.match(captured.input.messages[0].content,/cannot execute code, read files, access connectors, or run terminal commands/);
  const body=await response.json();
  assert.equal(body.status,'generated-text');
  assert.equal(body.text,codingDraftLabel+source.trim());
  assert.equal(body.verifiedAction,false);
  assert.deepEqual(body.actionReceipts,[]);
});

test('same server-bound mode is available in Slovak; normal mode retains limits',async()=>{
  const models=[];
  const run=async(_model,input)=>{models.push(input);return {response:'Draft code only.'}};
  assert.equal((await send('/kodovanie Navrhni kód',run)).status,200);
  const ordinary=await send('Hello',run);
  assert.equal(ordinary.status,200);
  assert.equal(models[0].max_tokens,chatBounds(true).maxTokens);
  assert.equal(models[1].max_tokens,chatBounds(false).maxTokens);
  assert.equal((await ordinary.json()).text,'Draft code only.');
});

test('additional allowed identities, missing identity, forged input and other endpoints do not enable coding mode',async()=>{
  const run=()=>assert.fail('Denied request must never invoke model');
  for(const options of [
    {email:other},{email:null},{email:'unknown@example.invalid'},
    {requestOrigin:'https://elsewhere.invalid'},{path:'/api/tools/check'},{path:'/api/web/page'},
  ]) assert.equal((await send('/coding Test',run,options)).status,403,JSON.stringify(options));
  assert.equal((await send('Normal chat',run,{extra:{CODING_DRAFT_MODE:true}})).status,400);
  const help=await send('/coding',run);
  assert.equal(help.status,200);assert.equal((await help.json()).status,'module-text');
});

test('truth verifier continues blocking false executed claims; oversized coding responses are rejected',async()=>{
  const blocked=await send('/coding Draft some code',async()=>({response:'Command was executed.'}));
  assert.equal(blocked.status,422);
  assert.deepEqual(await blocked.json(),{status:'blocked-action-claim',actionReceipts:[]});
  const oversized=await send('/coding Draft some code',async()=>({response:'x'.repeat(16001)}));
  assert.equal(oversized.status,503);
  assert.equal((await oversized.json()).reason,'invalid-inference-output');
  const normal=await send('Ordinary message',async()=>({response:'x'.repeat(8001)}));
  assert.equal(normal.status,503);
  assert.equal((await normal.json()).reason,'invalid-inference-output');
});

test('ordinary budget expires at 8s while coding survives 9s and has bounded 45s timeout',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const pending=async message=>{
    let invoked;const started=new Promise(resolve=>{invoked=resolve});
    const result=send(message,()=>new Promise(resolve=>{invoked();setTimeout(()=>resolve({response:'Draft only.'}),9000)}));
    await started; return {result};
  };
  const ordinary=await pending('ordinary question');
  t.mock.timers.tick(8000);
  assert.equal((await (await ordinary.result).json()).reason,'inference-timeout');
  t.mock.timers.tick(1000);
  const coding=await pending('/coding Long task');
  t.mock.timers.tick(9000);
  assert.equal((await coding.result).status,200);
  let invoked; const started=new Promise(resolve=>{invoked=resolve});
  const never=send('/coding Slow task',()=>new Promise(()=>invoked()));
  await started;
  t.mock.timers.tick(45000);
  assert.equal((await (await never).json()).reason,'inference-timeout');
});

test('actual served browser script budgets coding request 60s and ordinary 20s',async()=>{
  const response=await serveProductionWorkspace(new Request(origin+'/assets/chat.js'),{
    TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:owner,ACCESS_AUDIENCE:'fixture-aud'
  },ctx(owner),portal);
  assert.equal(response.status,200);
  const script=await response.text();
  assert.match(script,/isCodingDraft\.test\(message\) \? 60000 : 20000/);
  assert.match(script,/const endpoint = isCodingDraft\.test\(message\)/);
  assert.match(script,/\}, requestTimeoutMs\)/);
});
