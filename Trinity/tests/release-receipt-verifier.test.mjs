import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {canonicalJson} from '../../packages/contracts/src/tap.js';
import {verifyUnifiedReceipt} from '../src/truth.js';
import {receiptDigest,verifyReleaseReceipt} from '../src/release-receipt-verifier.mjs';
import {TruthAssertionEngine} from '../../packages/contracts/src/truth-policy.js';
const now=1780000000000;
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const h=c=>c.repeat(64);
function make(){
 const receipt={receiptId:'fixture-r',tool:'test',action:'validate',status:'success',startedAt:'2026-01-01T00:00:00.000Z',completedAt:'2026-01-01T00:00:01.000Z',durationMs:1000,actor:{type:'agent',id:'neo'},evidence:[{type:'test',id:'fixture-artifact',afterHash:'sha256:'+h('a'),description:''}],ledger:{eventId:'fixture-event',hash:h('c'),signedAt:'2026-01-01T00:00:01.000Z'}};
 const a={version:'trinity.release-receipt.v1',verdict:'VERIFIED_PASS',receiptSha256:receiptDigest(receipt),receiptId:receipt.receiptId,taskId:'fixture-task',executionId:'fixture-run',attempt:1,inputSha256:h('b'),artifactSha256:h('a'),authorId:'neo',verifierId:'jericho',issuedAtMs:now-1000,expiresAtMs:now+1000};
 const trust={verifierPublicKeys:new Map([['jericho',publicKey]]),expected:{receiptId:a.receiptId,taskId:a.taskId,executionId:a.executionId,attempt:a.attempt,inputSha256:a.inputSha256,artifactSha256:a.artifactSha256,authorId:a.authorId,revoked:false,previousAttempt:null}};
 const attest=()=>({...a,signature:sign(null,Buffer.from(canonicalJson(a)),privateKey).toString('base64url')});
 const run=()=>verifyReleaseReceipt(receipt,attest(),trust,now);
 return {receipt,a,trust,attest,run};
}
test('real detached Ed25519 verification, independent key and current readback digest only; no release authorization',()=>{
 const f=make(),r=f.run();
 assert.equal(r.ok,true);
 assert.equal(r.verdict,'VERIFIED_PASS');
 assert.equal(r.authorizationGranted,false);
 assert.equal(verifyUnifiedReceipt(f.receipt,f.attest(),f.trust,now),true);
 assert.equal(verifyUnifiedReceipt(f.receipt),false);
});
test('HTTP 200, self-asserted independent fields and unsigned or forged receipt cannot pass',()=>{
 const f=make(); assert.equal(verifyUnifiedReceipt({...f.receipt,independent_verified:true}),false);
 f.receipt.evidence[0].type='http';f.a.receiptSha256=receiptDigest(f.receipt);
 assert.equal(f.run().reason,'RECEIPT_EVIDENCE_MISMATCH');
 const g=make(),a=g.attest();a.signature='A'.repeat(86);
 assert.equal(verifyReleaseReceipt(g.receipt,a,g.trust,now).reason,'ATTESTATION_SIGNATURE_INVALID');
 g.a.verifierId='neo';assert.equal(g.run().reason,'ATTESTATION_INVALID');
});
test('trusted key, current artifact, invocation, nonrevocation and unexpired attestation are mandatory',()=>{
 for(const patch of [{artifactSha256:h('d')},{executionId:'other'},{revoked:true}]){
  const f=make();Object.assign(f.trust.expected,patch);assert.equal(f.run().ok,false);
 }
 const f=make();f.trust.verifierPublicKeys.clear();assert.equal(f.run().reason,'TRUSTED_VERIFIER_MISSING');
 const g=make();g.a.expiresAtMs=now;assert.equal(g.run().reason,'ATTESTATION_INVALID');
 const m=make();m.receipt.evidence[0].description='tampered';assert.equal(m.run().reason,'RECEIPT_EVIDENCE_MISMATCH');
 const x=make();delete x.trust.expected.previousAttempt;assert.equal(x.run().reason,'TRUSTED_CONTEXT_MISSING');
});
test('a failed attempt requires trusted prior state and genuinely different held-out digest',()=>{
 const f=make();f.a.attempt=2;f.trust.expected.attempt=2;
 assert.equal(f.run().reason,'PRIOR_ATTEMPT_UNVERIFIED');
 f.trust.expected.previousAttempt={attempt:1,taskId:f.a.taskId,status:'FAIL',inputSha256:f.a.inputSha256};
 assert.equal(f.run().reason,'HELD_OUT_INPUT_REUSED');
 f.a.inputSha256=h('e');f.trust.expected.inputSha256=f.a.inputSha256;
 assert.equal(f.run().ok,true);
});
test('secret-like output from actual assertion and receipt validation stops without echoing',async()=>{
 const synthetic='ghp_'+'a'.repeat(24);
 const result={toolName:'fixture',exitCode:1,stderr:synthetic,rawOutput:''};
 await assert.rejects(TruthAssertionEngine.assertExecution(result),e=>e.code==='SECRET_PATTERN_DETECTED'&&!JSON.stringify(e).includes(synthetic)&&!e.message.includes(synthetic));
 const f=make();f.receipt.evidence[0].description=synthetic;
 const r=f.run();assert.equal(r.reason,'SECRET_PATTERN_DETECTED');assert.ok(!JSON.stringify(r).includes(synthetic));
 const cyclic={};cyclic.self=cyclic;
 await assert.rejects(TruthAssertionEngine.assertExecution({toolName:'fixture',exitCode:0,rawOutput:cyclic}),{code:'EVIDENCE_SHAPE_INVALID'});
});
