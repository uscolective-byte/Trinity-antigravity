import {test} from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import {toolCheck} from '../src/rebuild-tool-check.mjs';
import {clockReply,toolReply} from '../src/rebuild-tools.mjs';
import {buildStaticPage} from '../src/rebuild-web-builder.mjs';

const now = new Date('2026-12-17T14:37:00.000Z');
const services = {now, clock:clockReply, calculate:toolReply, buildPage:buildStaticPage};
const state = (reply,id) => reply.source.checks.find(item=>item.id===id).status;
const chat = (message, environment={}, origin='http://localhost') => portal.fetch(
  new Request('http://localhost/api/chat', {method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message})}),
  {REBUILD_MODE:'local-training', ...environment}
);

test('Smoke check calls real local tools; skips inference and keeps receipts empty',async()=>{
  const result=await toolCheck({...services,
    bridgeStatus:()=>({status:'recent-signal', observedAt:now.toISOString()}),
    inference:()=>assert.fail('Unrequested inference')
  });
  assert.deepEqual(result.source.checks.map(x=>x.status),['verified','verified','verified','verified','not-checked','unavailable']);
  assert.deepEqual(result.actionReceipts,[]);
  assert.equal(result.source.observedAt,now.toISOString());
});
test('Stale bridge, incorrect arithmetic and inference errors are not marked verified',async()=>{
  const result=await toolCheck({...services,calculate:()=> 'wrong 0',includeAI:true,
    bridgeStatus:()=>({status:'stale-signal', observedAt:now.toISOString()}),
    inference:()=>{throw Error('private upstream detail');}
  });
  for(const id of ['calculator','pc-heartbeat','ai'])assert.equal(state(result,id),'unverified');
  assert.doesNotMatch(result.text,/private upstream detail/);
});
test('The new command is routed through regular origin protection and performs no model request by default',async()=>{
  let count=0; const env={AI:{async run(){count++;return {response:'TRINITY_OK'};}},CHAT_MODEL:'@cf/test/model'};
  assert.equal((await chat('/over-nastroje',env,'https://other.invalid')).status,403);
  const x=await chat('/over-nastroje',env);
  assert.equal(x.status,200);
  const reply=await x.json();
  assert.equal(state(reply,'clock'),'verified');
  assert.equal(state(reply,'calculator'),'verified');
  assert.equal(state(reply,'web-draft'),'verified');
  assert.equal(state(reply,'ai'),'not-checked');
  assert.equal(count,0);
  assert.deepEqual(reply.actionReceipts,[]);
});
test('Optional live model probe uses a fixed input and verifies the returned token via the guarded chat path',async()=>{
  let count=0; const env={AI:{async run(model,{messages}){count++; assert.equal(messages.at(-1).role,'user');assert.equal(messages.at(-1).content,'Reply with exactly the token TRINITY_OK and no other text.');return {response:'TRINITY_OK'};}},CHAT_MODEL:'@cf/test/model'};
  const x=await chat('/over-nastroje ai',env);
  assert.equal(x.status,200);
  assert.equal(state(await x.json(),'ai'),'verified');
  assert.equal(count,1);
});
test('Dedicated portal endpoint accepts only checks and cannot become a generic model or command relay', async () => {
  const request = (message) => new Request('http://localhost/api/tools/check', {
    method:'POST', headers:{origin:'http://localhost','content-type':'application/json'}, body:JSON.stringify({message}),
  });
  const env = {REBUILD_MODE:'local-training'};
  assert.equal((await portal.fetch(request('Send an email'),env)).status,400);
  const x = await portal.fetch(request('/verify-tools'),env);
  assert.equal(x.status,200);
  assert.equal(state(await x.json(),'clock'),'verified');
  assert.equal((await portal.fetch(new Request('https://auru.space/api/tools/check'),{REBUILD_MODE:'access-portal'})).status,403);
  const script=await portal.fetch(new Request('http://localhost/assets/chat.js'),env);
  assert.match(await script.text(),/isToolCheck\.test\(message\) \? 'api\/tools\/check'/);
});

test('R2 check reports evidence without exposing archive excerpts or thrown details', async () => {
  const valid = await toolCheck({...services,
    archiveStatus: () => ({state:'verified',record:{sections:['private archive data']}}),
  });
  assert.equal(state(valid,'archive'),'verified');
  assert.match(valid.text,/SHA-256 sedí/);
  assert.doesNotMatch(JSON.stringify(valid),/private archive data/);
  const failed = await toolCheck({...services,archiveStatus:()=>{throw new Error('private upstream detail');}});
  assert.equal(state(failed,'archive'),'unavailable');
  assert.doesNotMatch(JSON.stringify(failed),/private upstream detail/);
});
