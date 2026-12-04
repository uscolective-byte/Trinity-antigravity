import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sign,authenticate,connectionState,VERSION} from './protocol.mjs';
test('valid signature accepted once; replay and tampering rejected',async()=>{
 const secret='evaluation-only-key-'.repeat(3), now=Date.now();
 const envelope={version:VERSION,action:'heartbeat',deviceId:'test-device',nonce:'a'.repeat(32),timestamp:now};
 const used=new Set();
 const consume=async(device,nonce)=>{const key=device+nonce;if(used.has(key))return false;used.add(key);return true;};
 const signature=await sign(secret,envelope);
 assert.equal(await authenticate(secret,{...envelope,deviceId:'other'},signature,consume,now),false);
 assert.equal(await authenticate(secret,envelope,signature,consume,now+31000),false);
 assert.equal(await authenticate(secret,envelope,signature,consume,now),true);
 assert.equal(await authenticate(secret,envelope,signature,consume,now),false);
});
test('heartbeat never proves execution',()=>{
 assert.equal(connectionState(undefined).bridgeStatus,'NOT_CONNECTED');
 assert.equal(connectionState(1000,47000).bridgeStatus,'NOT_CONNECTED');
 assert.equal(connectionState(1000,2000).bridgeStatus,'HEARTBEAT_OBSERVED');
 assert.equal(connectionState(1000,2000).executionAvailable,false);
});
