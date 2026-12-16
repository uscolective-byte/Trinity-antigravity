import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {heartbeatAudience, trainingDevice, heartbeatPath, signedBytes, receiveTrainingHeartbeat, recordTrainingHeartbeat} from './training-ingress.mjs';

const algorithm = {name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
const {privateKey,publicKey}=await webcrypto.subtle.generateKey(algorithm,true,['sign','verify']);
const timestamp=Date.now();
const signature=Buffer.from(await webcrypto.subtle.sign(algorithm.name,privateKey,signedBytes(timestamp))).toString('base64url');
const values=new Map();
const tx={get:k=>values.get(k),put:(k,v)=>values.set(k,v)};
const env={BRIDGE_SUMMARY_DEVICE:trainingDevice,TRAINING_HEARTBEAT_PUBLIC_JWK:JSON.stringify(await webcrypto.subtle.exportKey('jwk',publicKey)),
  BRIDGE_STATE:{idFromName:d=>{assert.equal(d,trainingDevice);return d;},get:()=>({fetch:(_,r)=>recordTrainingHeartbeat({transaction:f=>f(tx)},Number(r.body),timestamp)})}};
const req=(data={timestamp,signature},path=heartbeatPath, method='POST')=>new Request('https://'+heartbeatAudience+path,{
  method, ...(method==='POST'?{body:JSON.stringify(data),headers:{'content-type':'application/json'}}:{})});
test('fixed signer accepts real signature once; replay cannot refresh lastSeen',async()=>{
  assert.equal((await receiveTrainingHeartbeat(req(),env,timestamp)).status,204);
  assert.equal(values.get('lastSeen'),timestamp);
  assert.equal((await receiveTrainingHeartbeat(req(),env,timestamp+500)).status,409);
  assert.equal(values.get('lastSeen'),timestamp);
});
test('wrong signature, timestamp or sender payload cannot be accepted',async()=>{
  for (const data of [{timestamp,signature:'A'.repeat(342)},{timestamp:timestamp+1,signature},{timestamp,signature,action:'other'},{timestamp:timestamp+46000,signature}])
    assert.equal((await receiveTrainingHeartbeat(req(data),env,timestamp)).status,401);
});
test('fails closed without key; cannot read status, call a command, or send oversized data',async()=>{
  assert.equal((await receiveTrainingHeartbeat(req(),{},timestamp)).status,503);
  assert.equal((await receiveTrainingHeartbeat(req(undefined,'/internal/read-summary','GET'),env,timestamp)).status,404);
  assert.equal((await receiveTrainingHeartbeat(req(undefined,'/v3/bridge'),env,timestamp)).status,404);
  assert.equal((await receiveTrainingHeartbeat(req({timestamp,signature:'x'.repeat(1000)}),env,timestamp)).status,413);
});
