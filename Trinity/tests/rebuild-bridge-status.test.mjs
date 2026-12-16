import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';
import { readRebuildBridgeStatus as read } from '../src/rebuild-bridge-status.js';

const now = 1797370000000;
const opts = { now: () => now, timeoutMs: 8 };
const ready = (bridgeStatus, lastSeen) => ({bridgeStatus,lastSeen,executionAvailable:false,verifiedExecution:false});
const binding = (data) => ({ readStatus: async () => data });
test('bridge status separates no binding, no signal, current and stale', async () => {
  for (const [source, expected] of [
    [undefined,'not-configured'],
    [binding(ready('NOT_CONNECTED',null)),'no-signal'],
    [binding(ready('HEARTBEAT_OBSERVED',now-45000)),'recent-signal'],
    [binding(ready('HEARTBEAT_OBSERVED',now-45001)),'stale-signal'],
  ]) {
    const state = await read(source, opts);
    assert.equal(state.status, expected);
    assert.equal(state.executionAvailable, false);
  }
});
test('training status covers one-minute cadence and jitter without changing other modes', async () => {
  const cases = [
    [ready('NOT_CONNECTED', now - 60_000), 'recent-signal'],
    [ready('NOT_CONNECTED', now - 75_000), 'recent-signal'],
    [ready('NOT_CONNECTED', now - 90_000), 'recent-signal'],
    [ready('NOT_CONNECTED', now - 90_001), 'stale-signal'],
    [ready('NOT_CONNECTED', null), 'no-signal'],
    [ready('NOT_CONNECTED', now + 1), 'unverified'],
    [ready('UNKNOWN', now - 60_000), 'unverified'],
    [{ ...ready('NOT_CONNECTED', now - 60_000), verifiedExecution: true }, 'unverified'],
  ];
  for (const [data, status] of cases) {
    const state = await read(binding(data), { ...opts, minuteHeartbeat: true });
    assert.equal(state.status, status);
    assert.equal(state.executionAvailable, false);
  }
  assert.equal((await read(binding(cases[0][0]), opts)).status, 'stale-signal');
});
test('bridge status refuses malformed, future and execution-capable evidence and timeouts', async () => {
  for (const source of [binding(ready('HEARTBEAT_OBSERVED',now+1)), binding({}),
    binding({...ready('HEARTBEAT_OBSERVED',now),executionAvailable:true}),
    {readStatus:async()=>{throw Error('private data');}}, {readStatus:()=>new Promise(()=>{})}]) {
    assert.deepEqual(await read(source, opts), {
      status:'unverified',observedAt:null,scope:'heartbeat-only',executionAvailable:false,
    });
  }
});
test('authenticated bridge endpoint only makes a fixed read call and strips device details', async () => {
  let reads=0;
  const env = {
    REBUILD_MODE:'access-training',ACCESS_AUDIENCE:'test-aud',
    PC_BRIDGE_V3_SUMMARY:{async readStatus(...args){
      assert.deepEqual(args,[]); reads++;
      return {...ready('NOT_CONNECTED',Date.now()-60_000),deviceId:'private-id',host:'private-host'};
    }},
  };
  const make = (method='GET') => new Request('https://auru.dev/trinity-rebuild/api/bridge/status?target=ignored',{method});
  assert.equal((await worker.fetch(make(),env)).status,403);
  const ctx={access:{aud:'test-aud'}};
  assert.equal((await worker.fetch(make('POST'),env,ctx)).status,405);
  const reply=await worker.fetch(make(),env,ctx);
  const payload=await reply.json();
  assert.equal(payload.status,'recent-signal');
  assert.equal(payload.executionAvailable,false);
  assert.equal(Object.keys(payload).length,4);
  assert.equal(reads,1);
});
test('local user view distinguishes unknown PC from an offline computer', async () => {
  const page = await worker.fetch(new Request('http://127.0.0.1/bridge-status'),{REBUILD_MODE:'local-training'});
  assert.match(await page.text(),/Neviem, či je PC online/);
});

test('production owner reads the verified Dell summary without execution', async () => {
  const request = new Request('https://auru.space/api/bridge/status');
  const env = {
    REBUILD_MODE:'access-portal', ACCESS_OWNER_EMAIL:'owner@example.test', ACCESS_AUDIENCE:'prod',
    PC_BRIDGE_SIGNAL_PROFILE:'signed-dell-minute',
    PC_BRIDGE_V3_SUMMARY:{async readStatus(...args){
      assert.deepEqual(args,[]);
      return ready('NOT_CONNECTED',Date.now()-60_000);
    }},
  };
  assert.equal((await worker.fetch(request,env)).status,403);
  const ctx={access:{aud:'prod',getIdentity:async()=>({email:'owner@example.test'})}};
  assert.equal((await (await worker.fetch(request,env,ctx)).json()).status,'recent-signal');
  const locked = await (await worker.fetch(request,{...env,PC_BRIDGE_SIGNAL_PROFILE:undefined},ctx)).json();
  assert.equal(locked.status,'stale-signal');
  assert.equal(locked.executionAvailable,false);
});
