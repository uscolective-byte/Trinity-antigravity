import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BridgeState} from '../../PC-Bridge-V3/worker.mjs';
import {sign,VERSION} from '../../PC-Bridge-V3/protocol.mjs';
import {getPCBridgeV3Status} from '../src/pc-bridge-v3-status.js';
const statusKey='test-read-only-status-credential-0000000001';
const heartbeatKey='test-device-heartbeat-credential-00000001';

function setup() {
  const records = new Map();
  const storage = {
    transaction: fn => fn({get: async key=>records.get(key),put: async(key,val)=>records.set(key,val)}),
    get: async key => records.get(key),
    put: async (key,val) => records.set(key,val),
    setAlarm: async()=>{},
  };
  const state=new BridgeState({storage},{BRIDGE_STATUS_KEY:statusKey,BRIDGE_KEY:heartbeatKey});
  const env={PC_BRIDGE_V3_STATUS_KEY:statusKey,PC_BRIDGE_V3_STATUS_DEVICE_ID:'fixture-pc',
    PC_BRIDGE_V3_STATUS:{fetch:(u,i)=>state.fetch(new Request(u,i))}};
  return {env,state,records};
}

test('the isolated status key can read but cannot register a heartbeat',async()=>{
  const {env,state,records}=setup();
  let r=await getPCBridgeV3Status(env);
  assert.deepEqual(r,{available:true,status:'no_recent_heartbeat',heartbeat_observed:false,execution_available:false});
  assert.equal(records.has('lastSeen'),false);
  const envelope={version:VERSION,action:'heartbeat',deviceId:'fixture-pc',
    nonce:'0123456789abcdef0123456789abcdef',timestamp:Date.now()};
  const request = async key=>new Request('https://fixture.internal/v3/bridge',{method:'POST',
    body:JSON.stringify({envelope,signature:await sign(key,envelope)})});
  assert.equal((await state.fetch(await request(statusKey))).status,401);
  assert.equal(records.has('lastSeen'),false);
  assert.equal((await state.fetch(await request(heartbeatKey))).status,200);
  assert.deepEqual(await getPCBridgeV3Status(env),{
    available:true,status:'heartbeat_observed',heartbeat_observed:true,execution_available:false
  });
});

test('missing configuration, errors and unverifiable responses fail closed',async()=>{
  const {env}=setup();
  let calls=0;
  assert.equal((await getPCBridgeV3Status({...env,PC_BRIDGE_V3_STATUS_KEY:null})).status,'not_configured');
  assert.equal((await getPCBridgeV3Status({...env,PC_BRIDGE_V3_STATUS_KEY:'wrong-status-test-credential-000000000'})).status,'unverified');
  assert.deepEqual(await getPCBridgeV3Status({...env,PC_BRIDGE_V3_STATUS:{fetch:()=>{
    calls++;return Response.json({bridgeStatus:'HEARTBEAT_OBSERVED',executionAvailable:true,verifiedExecution:true});
  }}}),{available:false,status:'unverified',heartbeat_observed:false,execution_available:false,reason:'unsupported_bridge_response'});
  assert.equal(calls,1);
});

test('status diagnostics distinguish rejection, transport failure, and malformed replies',async()=>{
  const {env}=setup();
  const probe = fetch => getPCBridgeV3Status({...env,PC_BRIDGE_V3_STATUS:{fetch}});
  for (const [fetch,reason] of [
    [()=>new Response(null,{status:403}),'bridge_rejected_status_request'],
    [()=>new Response(null,{status:503}),'bridge_unavailable'],
    [()=>{throw new DOMException('private upstream timeout','TimeoutError');},'bridge_timeout'],
    [()=>{throw new Error('private upstream request details');},'bridge_unavailable'],
    [()=>new Response('not json'),'unsupported_bridge_response'],
  ]) {
    assert.deepEqual(await probe(fetch),{
      available:false,status:'unverified',heartbeat_observed:false,execution_available:false,reason
    });
  }
});

test('production reads the internal heartbeat summary without a device key or job call',async()=>{
  let reads=0;
  const env={PC_BRIDGE_V3_SUMMARY:{
    readStatus:async()=>{reads++;return {
      bridgeStatus:'HEARTBEAT_OBSERVED',lastSeen:Date.now(),executionAvailable:false,verifiedExecution:false
    };},
    gatewayHealthJob:()=>assert.fail('status must never create a job')
  }};
  assert.deepEqual(await getPCBridgeV3Status(env),{
    available:true,status:'heartbeat_observed',heartbeat_observed:true,execution_available:false
  });
  assert.equal(reads,1);
});

test('production rejects implausible timestamps, stale observations, and execution claims',async()=>{
  const read = data => getPCBridgeV3Status({PC_BRIDGE_V3_SUMMARY:{readStatus:async()=>({
    bridgeStatus:'HEARTBEAT_OBSERVED',executionAvailable:false,verifiedExecution:false,...data
  })}});
  assert.equal((await read({lastSeen:Date.now()-46000})).status,'no_recent_heartbeat');
  assert.equal((await read({lastSeen:Date.now()+60000})).status,'unverified');
  assert.equal((await read({lastSeen:null})).status,'unverified');
  assert.equal((await read({lastSeen:Date.now(),verifiedExecution:true})).status,'unverified');
});
