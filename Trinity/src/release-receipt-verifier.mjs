// Detached independent verifier assertion, no self-asserted/pass flags and no release action.
// The host MUST obtain trusted context, public keys, actual artifact readback and prior attempt
// state from a private independently controlled store; never build those from request JSON.
import {createHash,verify} from 'node:crypto';
import {canonicalJson} from '../../packages/contracts/src/tap.js';
import {inspectEvidence} from '../../packages/contracts/src/evidence-safety.js';
import {UnifiedReceiptSchema} from '../../packages/contracts/src/receipt.js';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const str=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x;
const verdict=(reason)=>Object.freeze({ok:false,verdict:'BLOCKED_MISSING_EVIDENCE',reason});
const exact=(obj,keys)=>obj&&typeof obj==='object'&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
export const receiptDigest=receipt=>createHash('sha256').update(canonicalJson(receipt),'utf8').digest('hex');
const fields=['version','verdict','receiptSha256','receiptId','taskId','executionId','attempt','inputSha256','artifactSha256','authorId','verifierId','issuedAtMs','expiresAtMs','signature'];
export function verifyReleaseReceipt(receipt,attestation,trust,now=Date.now()){
 try{
  const unsafe=inspectEvidence({receipt,attestation});
  if(unsafe)return verdict(unsafe);
  if(!trust||!(trust.verifierPublicKeys instanceof Map)||!trust.expected||trust.expected.revoked!==false||
     !Object.hasOwn(trust.expected,'previousAttempt')||!Number.isSafeInteger(now))return verdict('TRUSTED_CONTEXT_MISSING');
  const expected=trust.expected;
  if(!exact(attestation,fields)||attestation.version!=='trinity.release-receipt.v1'||attestation.verdict!=='VERIFIED_PASS'||
     ![attestation.receiptSha256,attestation.inputSha256,attestation.artifactSha256].every(hex)||
     ![attestation.receiptId,attestation.taskId,attestation.executionId,attestation.authorId,attestation.verifierId].every(str)||
     !Number.isSafeInteger(attestation.attempt)||attestation.attempt<1||
     !Number.isSafeInteger(attestation.issuedAtMs)||!Number.isSafeInteger(attestation.expiresAtMs)||
     attestation.issuedAtMs>now||attestation.expiresAtMs<=now||attestation.expiresAtMs-attestation.issuedAtMs>300000||
     attestation.authorId===attestation.verifierId)return verdict('ATTESTATION_INVALID');
  const parsed=UnifiedReceiptSchema.safeParse(receipt);
  if(!parsed.success||receipt.status!=='success'||receipt.actor.id!==attestation.authorId||
     !receipt.evidence.some(e=>e.type!=='http'&&[attestation.artifactSha256,'sha256:'+attestation.artifactSha256].includes(e.afterHash))||
     !/^sha256:[a-f0-9]{64}$|^[a-f0-9]{64}$/.test(receipt.ledger?.hash||'')||
     receipt.receiptId!==attestation.receiptId||receiptDigest(receipt)!==attestation.receiptSha256)return verdict('RECEIPT_EVIDENCE_MISMATCH');
  // Immutable context from the current authorized task and independent artifact readback.
  for(const k of ['receiptId','taskId','executionId','attempt','inputSha256','artifactSha256','authorId'])
   if(expected[k]!==attestation[k])return verdict('CURRENT_CONTEXT_MISMATCH');
  const prev=expected.previousAttempt;
  if(attestation.attempt===1?prev!==null:(!prev||prev.attempt!==attestation.attempt-1||prev.taskId!==attestation.taskId||
     !hex(prev.inputSha256)||!['FAIL','BLOCKED_MISSING_EVIDENCE','VERIFIED_PASS'].includes(prev.status)))return verdict('PRIOR_ATTEMPT_UNVERIFIED');
  if(prev?.status==='FAIL'&&prev.inputSha256===attestation.inputSha256)return verdict('HELD_OUT_INPUT_REUSED');
  const key=trust.verifierPublicKeys.get(attestation.verifierId);
  if(key?.type!=='public'||key.asymmetricKeyType!=='ed25519'||typeof attestation.signature!=='string'||
     !/^[A-Za-z0-9_-]{86}$/.test(attestation.signature))return verdict('TRUSTED_VERIFIER_MISSING');
  const {signature,...body}=attestation,bytes=Buffer.from(signature,'base64url');
  if(bytes.toString('base64url')!==signature||!verify(null,Buffer.from(canonicalJson(body),'utf8'),key,bytes))return verdict('ATTESTATION_SIGNATURE_INVALID');
  return Object.freeze({ok:true,verdict:'VERIFIED_PASS',receiptId:attestation.receiptId,executionId:attestation.executionId,
     receiptSha256:attestation.receiptSha256,artifactSha256:attestation.artifactSha256,authorizationGranted:false});
 }catch{return verdict('RECEIPT_VERIFICATION_FAILED');}
}
