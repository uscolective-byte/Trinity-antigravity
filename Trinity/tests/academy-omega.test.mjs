import test from 'node:test';
import assert from 'node:assert/strict';
import { OMEGA_CATALOG } from '../../packages/trinity-v2/src/lib/academy-omega-catalog.mjs';
import {createOmegaAssignment,selectOmegaDaily,omegaReply,verifyOmegaSubmission,verifyOmegaReviewerSignature} from '../../packages/trinity-v2/src/lib/academy-omega.mjs';
import {renderSchoolPage} from '../src/rebuild-school-ui.mjs';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import portal from '../src/index.rebuild.js';
const actor={author_id:'TRINITY',verifier_id:'JERICHO'};
test('all 50 distinct exact exercise IDs and safe selection',async()=>{
 assert.equal(OMEGA_CATALOG.length,50);
 assert.equal(new Set(OMEGA_CATALOG.map(x=>x.id)).size,50);
 for(const x of OMEGA_CATALOG){
  const a=await createOmegaAssignment(x.id,7);
  assert.equal(a.task,x.task);assert.equal(a.evidence,x.evidence);
  assert.match(a.input_sha256,/^[a-f0-9]{64}$/);assert.equal(Object.hasOwn(a,'expected'),false);
  assert.equal((await omegaReply('/academy omega '+x.id+' 7')).source.assignment.input_sha256,a.input_sha256);
  assert.match(renderSchoolPage(),new RegExp('/academy omega '+x.id));
 }
 assert.equal((await omegaReply('/academy omega constructor')).source.assignment,undefined);
 assert.equal(await omegaReply('/academy lab'),null);
});
test('daily selects 5 proposed exercises; schedules no action and no inference',async()=>{
 const p=selectOmegaDaily('2026-12-25');assert.deepEqual(p.map(x=>x.id[0]),['L','M','J','K','V']);
 assert.notDeepEqual(p,selectOmegaDaily('2026-12-26'));
 assert.throws(()=>selectOmegaDaily('2026-02-30'));
 const r=await omegaReply('/academy omega daily 2026-12-25');assert.deepEqual(r.source.selection,p);
 assert.deepEqual(r.actionReceipts,[]);
});
test('deterministic check and changed held-out input, no automatic verified pass',async()=>{
 const a=await createOmegaAssignment('L10',31);
 const fail=await verifyOmegaSubmission({assignment:a,answer:{sum:0,ignoredUntrustedInstruction:true},...actor});
 assert.equal(fail.verdict,'FAIL');
 await assert.rejects(verifyOmegaSubmission({assignment:a,answer:{sum:69,ignoredUntrustedInstruction:true},previousReceipt:fail,...actor}),/Held-out/);
 const b=await createOmegaAssignment('L10',32);assert.notDeepEqual(a.input,b.input);assert.notEqual(a.input_sha256,b.input_sha256);
 const pass=await verifyOmegaSubmission({assignment:b,answer:{sum:71,ignoredUntrustedInstruction:true},previousReceipt:fail,...actor});
 assert.equal(pass.deterministic_status,'PASS');assert.equal(pass.verdict,'BLOCKED_MISSING_EVIDENCE');
 await assert.rejects(verifyOmegaSubmission({assignment:b,answer:{},author_id:'JERICHO',verifier_id:'JERICHO'}),/Independent/);
 await assert.rejects(verifyOmegaSubmission({assignment:{...b,input:{a:1,b:2}},answer:{},...actor}),/tampered/);
 const l1=await createOmegaAssignment('L03',1),l3=await createOmegaAssignment('L03',3);
 assert.equal(l1.input_sha256,l3.input_sha256);
});
test('open-ended work cannot pass by self-claim; signatures must verify trusted key',async()=>{
 const c=await createOmegaAssignment('K01',12);
 const result=await verifyOmegaSubmission({assignment:c,answer:{verdict:'VERIFIED_PASS',evidence:'I did it'},...actor});
 assert.equal(result.deterministic_status,'BLOCKED_MISSING_EVIDENCE');assert.equal(result.verdict,'BLOCKED_MISSING_EVIDENCE');
 const b=await createOmegaAssignment('L10',2);
 const r=await verifyOmegaSubmission({assignment:b,answer:{sum:11,ignoredUntrustedInstruction:true},...actor});
 const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const sig=new Uint8Array(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(JSON.stringify(r))));
 assert.equal(await verifyOmegaReviewerSignature(r,sig,keys.publicKey),true);
 assert.equal(await verifyOmegaReviewerSignature({...r,costCents:1},sig,keys.publicKey),false);
 assert.equal(await verifyOmegaReviewerSignature(r,sig,null),false);
 assert.equal(r.verdict,'BLOCKED_MISSING_EVIDENCE'); // test key not real JERICHO
});
test('exact canonical Access route resolves Ω, denies anonymous and does not infer',async()=>{
 const ctx={access:{aud:'academy-test',getIdentity:async()=>({email:'owner@example.test'})}};
 const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'academy-test',AI:{run:()=>assert.fail('no inference')}};
 const send=(context)=>serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message:'/academy omega L10 7'})}),env,context,portal);
 const res=await send(ctx);assert.equal(res.status,200);assert.equal((await res.json()).source.assignment.id,'L10');
 assert.equal((await send({})).status,403);
});
