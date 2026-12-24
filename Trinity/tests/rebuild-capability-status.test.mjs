import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';
import { workspaceToolStatus, toolStatusReply } from '../src/rebuild-capability-status.mjs';

const unexpected = () => assert.fail('configuration status must not execute a tool or read private data');
const records = (reply) => Object.fromEntries(reply.source.items.map(x => [x.id,x]));
const fixture = {
  REBUILD_MODE:'access-portal', ACCESS_AUDIENCE:'tool-status-aud',
  ACCESS_OWNER_EMAIL:'owner@example.test', ACCESS_ADDITIONAL_OWNERS:'other@example.test',
  CHAT_MODEL:'@cf/test/private-model-value', AI:{run:unexpected},
  DEV_SITE_PREVIEWS:{get:unexpected,put:unexpected},
  PC_BRIDGE_V3_SUMMARY:{readStatus:unexpected},
  CHAT_MEMORY:{prepare:unexpected,batch:unexpected},
  advisoryTeam:unexpected, GITHUB_TOKEN:'secret-fixture-not-returned',
};
const origin = 'https://auru.space';
const ctx = email => ({access:{aud:'tool-status-aud',getIdentity:async()=>({email})}});
const request = (message, base = origin, path = '/api/workspace/chat') => new Request(base+path,{
  method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({message}),
});

test('runtime command inventory distinguishes implementation, configuration and unavailable capability without calls',()=>{
  const data = toolStatusReply('/tool-status',fixture,{hasScope:true,foundingOwner:true});
  const tools=records(data);
  assert.equal(tools['clock'].status,'implemented-not-probed');
  assert.equal(tools['model'].status,'configured-unverified');
  assert.equal(tools['memory'].status,'configured-unverified');
  assert.equal(tools['usc-private-preview'].status,'configured-unverified');
  assert.equal(tools['background-job'].status,'not-wired-to-chat');
  assert.equal(tools['remote-pc-execution'].command,null);
  assert.equal(data.source.checksPerformed,false);
  assert.deepEqual(data.actionReceipts,[]);
  assert.doesNotMatch(JSON.stringify(data),/owner@example|private-model-value|secret-fixture/);
});

test('missing bindings and different account cannot become availability claims',()=>{
  const items = Object.fromEntries(workspaceToolStatus({REBUILD_MODE:'access-portal'},{hasScope:true,foundingOwner:false}).map(x=>[x.id,x]));
  for(const id of ['model','pc-heartbeat','memory','advisory-team']) assert.equal(items[id].status,'not-configured');
  assert.equal(items['usc-private-preview'].status,'not-authorized-here');
  const denied=records(toolStatusReply('/tool-status',fixture,{hasScope:false,foundingOwner:false}));
  for(const id of ['browser-link','memory','advisory-team','usc-private-preview']) assert.equal(denied[id].status,'not-authorized-here');
});

test('exact command and bounded literal filter; user content is not interpreted',()=>{
  for (const command of ['show /tool-status','/tool-statusX',null]) assert.equal(toolStatusReply(command,fixture),null);
  const selected=toolStatusReply('/stav-nastrojov calculator',fixture);
  assert.deepEqual(selected.source.items.map(x=>x.id),['calculator']);
  for (const bad of ['/tool-status .*','/tool-status '+ 'x'.repeat(65),'/tool-status ; run']) {
    assert.equal(toolStatusReply(bad,fixture).source.items.length,0);
  }
  assert.match(selected.text,/nič som nespustila/);
});

test('protected workspace chat actually dispatches the inventory; only verified primary owner can request USC preview',async()=>{
  for (const [email,expected] of [
    ['owner@example.test','configured-unverified'],['other@example.test','not-authorized-here'],
  ]) {
    const res=await worker.fetch(request('/tool-status'),fixture,ctx(email));
    assert.equal(res.status,200);
    const data=await res.json();
    assert.equal(records(data)['usc-private-preview'].status,expected);
    assert.deepEqual(data.actionReceipts,[]);
  }
  assert.equal((await worker.fetch(request('/tool-status'),fixture,ctx('unknown@example.test'))).status,403);
  assert.equal((await worker.fetch(request('/tool-status'),fixture)).status,403);
});

test('local training never claims owner account or remote execution capabilities',async()=>{
  const local='http://127.0.0.1:8798';
  const res=await worker.fetch(request('/tool-status',local,'/api/chat'),{...fixture,REBUILD_MODE:'local-training'});
  assert.equal(res.status,200);
  const data=await res.json();
  assert.equal(records(data)['usc-private-preview'].status,'not-authorized-here');
  assert.equal(records(data)['background-job'].status,'not-wired-to-chat');
  assert.deepEqual(data.actionReceipts,[]);
});
