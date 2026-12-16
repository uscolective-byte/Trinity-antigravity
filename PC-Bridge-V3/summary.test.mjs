import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{BridgeState} from './worker.mjs';
import {readBoundBridgeSummary,summaryPath} from './summary.mjs';

test('summary reads the fixed device and never writes or exposes execution',async()=>{
  const seen=Date.now()-400;
  const store={get:async k=>{assert.equal(k,'lastSeen');return seen;},put:()=>assert.fail('write')};
  const object=new BridgeState({storage:store},{});
  const env={BRIDGE_SUMMARY_DEVICE:'demo-node',BRIDGE_STATE:{
    idFromName: name=>{assert.equal(name,'demo-node');return 42;},
    get:id=>{assert.equal(id,42);return object;},
  }};
  assert.deepEqual(await readBoundBridgeSummary(env),{bridgeStatus:'HEARTBEAT_OBSERVED',lastSeen:seen,
    executionAvailable:false,verifiedExecution:false});
  assert.equal((await worker.fetch(new Request('https://test.invalid'+summaryPath),env)).status,404);
  await assert.rejects(readBoundBridgeSummary({...env,BRIDGE_SUMMARY_DEVICE:'bad/device'}));
});

test('missing is not connected while future and absent timestamps cannot claim connection',async()=>{
  const stateFor=fetch=>({BRIDGE_SUMMARY_DEVICE:'demo-node',BRIDGE_STATE:{idFromName:()=>1,get:()=>({fetch})}});
  const empty=new BridgeState({storage:{get:async()=>undefined}},{});
  assert.deepEqual(await readBoundBridgeSummary(stateFor(req=>empty.fetch(req))),{bridgeStatus:'NOT_CONNECTED',
    lastSeen:null,executionAvailable:false,verifiedExecution:false});
  for(const sample of [{}, {lastSeen:Date.now()+60000}, {lastSeen:Date.now(),executionAvailable:true}]){
    await assert.rejects(readBoundBridgeSummary(stateFor(async()=>Response.json({
      bridgeStatus:'HEARTBEAT_OBSERVED',executionAvailable:false,verifiedExecution:false,...sample,
    }))));
  }
});
