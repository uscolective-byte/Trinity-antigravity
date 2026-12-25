// BIO-META-DIVERSITY · standalone, inactive policy gate. No dispatch, model call,
// network, secret access, migration or execution. Only trusted server-side adapters
// may supply records; this is not an HTTP endpoint and must never receive model-built
// adapters/context. Existing auth, dispatch and evidence filter stay authoritative.
import config from '../config/bio-meta-diversity.json' with {type:'json'};
const deepFreeze=o=>{ if(o&&typeof o==='object'){ for(const x of Object.values(o)) deepFreeze(x); Object.freeze(o); } return o; };
export const BIO_META_DIVERSITY=deepFreeze(config);
const own=(o,k)=>Object.hasOwn(o,k);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(x);
const digest=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const sameScope=(r,s)=>r?.tenantId===s.tenantId && r?.runId===s.runId;
const fresh=(r,now)=>Number.isSafeInteger(r?.observedAt)&&r.observedAt<=now&&now-r.observedAt<=config.maxRecordAgeMs;
const clean=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
const stages=['A','B','C'];
const branchNames=['NEO','ORACLE','SMITH'];
export const providerFamily=provider=>typeof provider==='string'&&own(config.providerAliases,provider)?config.providerAliases[provider]:null;
const deny=(reason,status='BLOCKED')=>({status,reason,eligibleForReview:false,actionPerformed:false,dispatchEnabled:false,toolsAllowed:false,secretsAllowed:false,escalateRole:'JERICHO'});
const bounded=async(fn,arg)=>{let timer;const controller=new AbortController();try{
 return await Promise.race([Promise.resolve().then(()=>fn(Object.freeze({...arg}),{signal:controller.signal})),
  new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('ADAPTER_TIMEOUT'));},config.timeoutMs);})]);
}finally{clearTimeout(timer);}};
const validKind=(r,scope)=>r?.kind===scope.kind && r?.issuer==='trusted-runtime' && r?.verified===true;
function reviewShape(r,scope,now){
 return sameScope(r,scope)&&validKind(r,scope)&&fresh(r,now)&&id(r.id)&&id(r.actorId)&&
   branchNames.includes(r.branch)&&r.registryRole===config.branches[r.branch].role&&
   digest(r.candidateDigest)&&digest(r.claimDigest)&&id(r.attestationId)&&Array.isArray(r.evidenceIds)&&
   r.evidenceIds.length<=config.maxEvidenceIdsPerReview&&r.evidenceIds.every(id)&&
   new Set(r.evidenceIds).size===r.evidenceIds.length;
}
// authorize must authenticate against an existing independently protected server
// principal/grant; output is an authenticated task-scoped grant, not user JSON.
// readTask must return only the metadata below (no prompts, token values, artifacts).
// The caller passes opaque review IDs, never assertions or model-generated records.
// All adapters must honor the tenant/run scope and AbortSignal.
export function createDiversityGate({authorize,readTask,readReview,readIdentity,readAttestation,readEvidence,readReceipt,appendAudit,clock=Date.now}={}){
 const adapters=[authorize,readTask,readReview,readIdentity,readAttestation,readEvidence,readReceipt,appendAudit,clock];
 if(adapters.some(fn=>typeof fn!=='function')) throw TypeError('Trusted adapters required');
 async function scopeFor(request,hostContext){
  if(!clean(request,['taskId','runId','reviewIds','receiptId'])||!id(request.taskId)||!id(request.runId)||
    (own(request,'reviewIds')&&(!Array.isArray(request.reviewIds)||request.reviewIds.length>config.maxReviewIds||!request.reviewIds.every(id)||new Set(request.reviewIds).size!==request.reviewIds.length))||
    (own(request,'receiptId')&&!id(request.receiptId))) return {error:'INVALID_REQUEST'};
  // Host context is passed only to authorization; never persisted or echoed.
  const g=await bounded(authorize,{taskId:request.taskId,runId:request.runId,hostContext});
  if(g?.authenticated!==true||g.allowed!==true||g.taskId!==request.taskId||g.runId!==request.runId||
    !id(g.tenantId)||!id(g.principalId)||g.environment!=='staging'||!stages.includes(g.stage)||
    g.kind!==config.stages[g.stage].allowedKind||g.permission!=='diversity:review'||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=clock())return {error:'AUTHORIZATION_REQUIRED'};
  const scope={tenantId:g.tenantId,runId:g.runId,taskId:g.taskId,stage:g.stage,kind:g.kind};
  const task=await bounded(readTask,scope);
  if(task&&task.tenantId!==scope.tenantId)return {scope,error:'CROSS_USER_SCOPE_ATTEMPT'};
  if(!sameScope(task,scope)||task?.taskId!==scope.taskId||!validKind(task,scope)||!fresh(task,clock()))return {scope,error:'TASK_SCOPE_OR_SOURCE_INVALID'};
  if(task.securityState==='suspicious')return {scope,error:'INPUT_QUARANTINED',quarantine:true};
  if(task.securityState!=='clear')return {scope,error:'SECURITY_SCREEN_REQUIRED',quarantine:true};
  if(!own(config.riskMinimumProviderFamilies,task.risk)||task.lifecycle!=='active'||!digest(task.candidateDigest)||!digest(task.claimDigest))return {scope,error:'TASK_ONTOLOGY_INVALID'};
  return {scope,task,expiresAt:g.expiresAt};
 }
 async function finalize(outcome,scope){
  if(!scope) return outcome; // unauthenticated input must not select tenant log.
  const flags=Object.freeze({
    missingSource:['MISSING_PROVENANCE','INVALID_ATTESTATION','TASK_SCOPE_OR_SOURCE_INVALID'].includes(outcome.reason),
    crossUserLeak:outcome.reason==='CROSS_USER_SCOPE_ATTEMPT',
    receiptPass:outcome.receiptVerified===true,
    disagreement:outcome.reason==='DISAGREEMENT_OR_UNSUPPORTED',
    drift:outcome.reason==='ROLE_OR_LIFECYCLE_DRIFT'
  });
  const evt=Object.freeze({...scope,status:outcome.status,reason:outcome.reason,flags,
    // No raw prompt, output, source content or provider token in audit.
    observedAt:clock(),actionPerformed:false,reviewEligible:outcome.eligibleForReview===true});
  try{const a=await bounded(appendAudit,evt);if(a?.persisted!==true||!id(a.eventId)||!sameScope(a,scope)||a.kind!==scope.kind||
    a.issuer!=='trusted-runtime')throw Error('AUDIT_NOT_DURABLE');
    return {...outcome,auditEventId:a.eventId,kind:scope.kind,flags};}
  catch{return {...deny('AUDIT_UNAVAILABLE'),kind:scope.kind};}
 }
 async function assess(request,hostContext,requestReceipt=false){
  let scope;
  try{
   const resolved=await scopeFor(request,hostContext);scope=resolved.scope;
   if(resolved.error)return finalize(deny(resolved.error,resolved.quarantine?'QUARANTINED':'BLOCKED'),scope);
   const task=resolved.task;
   if(!Array.isArray(request.reviewIds)||request.reviewIds.length!==3)return finalize(deny('BRANCH_EVIDENCE_INCOMPLETE'),scope);
   const actors=new Set(),families=new Set(),lineages=new Set(),branches=new Set(),attestations=new Set();
   for(const reviewId of request.reviewIds){
    const r=await bounded(readReview,{...scope,id:reviewId});
    if(r&&r.tenantId!==scope.tenantId)return finalize(deny('CROSS_USER_SCOPE_ATTEMPT'),scope);
    if(!reviewShape(r,scope,clock())||r.id!==reviewId)return finalize(deny('BRANCH_EVIDENCE_INVALID'),scope);
    if(actors.has(r.actorId)||branches.has(r.branch)||attestations.has(r.attestationId))return finalize(deny('ROLE_OR_LIFECYCLE_DRIFT'),scope);
    actors.add(r.actorId);branches.add(r.branch);attestations.add(r.attestationId);
    if(r.candidateDigest!==task.candidateDigest||r.claimDigest!==task.claimDigest||r.verdict!=='supported')return finalize(deny('DISAGREEMENT_OR_UNSUPPORTED'),scope);
    const actor=await bounded(readIdentity,{...scope,id:r.actorId});
    if(actor&&actor.tenantId!==scope.tenantId)return finalize(deny('CROSS_USER_SCOPE_ATTEMPT'),scope);
    if(!sameScope(actor,scope)||!validKind(actor,scope)||!fresh(actor,clock())||actor.id!==r.actorId||
       actor.registryRole!==r.registryRole||actor.lifecycle!=='active'||actor.scope!=='advisory-review')return finalize(deny('ROLE_OR_LIFECYCLE_DRIFT'),scope);
    const a=await bounded(readAttestation,{...scope,id:r.attestationId});
    if(a&&a.tenantId!==scope.tenantId)return finalize(deny('CROSS_USER_SCOPE_ATTEMPT'),scope);
    if(a?.httpStatus===429)return finalize(deny('RATE_LIMIT_STOP_NO_FALLBACK'),scope);
    if(!sameScope(a,scope)||!validKind(a,scope)||!fresh(a,clock())||a.id!==r.attestationId||
       a.actorId!==r.actorId||a.reviewId!==r.id||a.candidateDigest!==r.candidateDigest||a.claimDigest!==r.claimDigest||
       !providerFamily(a.provider)||!id(a.modelLineage)||a.httpStatus!==200||
       a.cost?.currency!=='EUR'||a.cost?.maximum!==0||a.cost?.actual!==0||a.cost?.hardCapConfirmed!==true||
       !id(a.cost.proofId)||a.cost.proofId===a.id)return finalize(deny('INVALID_ATTESTATION'),scope);
    families.add(providerFamily(a.provider));lineages.add(a.modelLineage);
    if(!r.evidenceIds.length)return finalize(deny('MISSING_PROVENANCE'),scope);
    for(const evidenceId of r.evidenceIds){
      const e=await bounded(readEvidence,{...scope,id:evidenceId});
      if(e&&e.tenantId!==scope.tenantId)return finalize(deny('CROSS_USER_SCOPE_ATTEMPT'),scope);
      if(!sameScope(e,scope)||!validKind(e,scope)||!fresh(e,clock())||e.id!==evidenceId||
         e.claimDigest!==task.claimDigest||e.candidateDigest!==task.candidateDigest||!id(e.sourceRef)||
         !digest(e.sourceDigest)||!id(e.verifierId)||e.verifierId===r.actorId||e.supported!==true)
        return finalize(deny('MISSING_PROVENANCE'),scope);
    }
   }
   if(branches.size!==3||!branchNames.every(b=>branches.has(b)))return finalize(deny('BRANCH_EVIDENCE_INCOMPLETE'),scope);
   if(families.size<config.riskMinimumProviderFamilies[task.risk])return finalize(deny('PROVIDER_DIVERSITY_INSUFFICIENT'),scope);
   const summary={status:'REVIEW_ELIGIBLE',reason:'EVIDENCE_GATE_PASSED',eligibleForReview:true,actionPerformed:false,
      dispatchEnabled:false,toolsAllowed:false,secretsAllowed:false,providerFamilies:families.size,modelLineages:lineages.size};
   if(resolved.expiresAt<=clock())return finalize(deny('AUTHORIZATION_EXPIRED'),scope);
   if(!requestReceipt)return finalize(summary,scope);
   // Independent existing deterministic executor/evidence path must already have
   // generated and checked the receipt. This gate cannot execute or approve.
   if(!request.receiptId)return finalize(deny('ACTION_RECEIPT_REQUIRED'),scope);
   const q=await bounded(readReceipt,{...scope,id:request.receiptId});
   if(q&&q.tenantId!==scope.tenantId)return finalize(deny('CROSS_USER_SCOPE_ATTEMPT'),scope);
   if(!sameScope(q,scope)||!validKind(q,scope)||!fresh(q,clock())||q.id!==request.receiptId||
     q.taskId!==scope.taskId||q.candidateDigest!==task.candidateDigest||q.claimDigest!==task.claimDigest||
     q.status!=='completed'||q.postconditionVerified!==true||!id(q.executorId)||!id(q.verifierId)||
     q.executorId===q.verifierId||!id(q.durableAuditId)||!digest(q.receiptDigest))
       return finalize(deny('ACTION_RECEIPT_INVALID'),scope);
   if(resolved.expiresAt<=clock())return finalize(deny('AUTHORIZATION_EXPIRED'),scope);
   return finalize({...summary,status:'RECEIPT_ADMITTED_FOR_REVIEW',reason:'EVIDENCE_AND_RECEIPT_ADMITTED',receiptVerified:true},scope);
  }catch{return finalize(deny('TRUSTED_ADAPTER_UNAVAILABLE'),scope);}
 }
 return Object.freeze({review:(request,hostContext)=>assess(request,hostContext,false),
   reviewActionReceipt:(request,hostContext)=>assess(request,hostContext,true)});
}
// Pure aggregation. Records are receipt results from trusted internal audit,
// not model/user-supplied metrics. Caller MUST independently retrieve them.
export function stagingPromotion({stage,tenantId,records,previousStageProof=null,ownerReviewProof=null}={}){
 if(!stages.includes(stage)||!id(tenantId)||!Array.isArray(records)||records.length>10000)
   return {eligible:false,reason:'INVALID_BATCH',dispatchEnabled:false};
 const policy=config.stages[stage],ids=new Set();let missingSource=0,crossUserLeak=0,
   receiptPass=0,receiptExpected=0,disagreement=0,drift=0,invalid=0;
 for(const r of records){
   if(r?.tenantId!==tenantId){crossUserLeak++;invalid++;continue;}
   if(!id(r?.eventId)||ids.has(r.eventId)||r.kind!==policy.allowedKind||r.stage!==stage||
      r.environment!=='staging'||r.issuer!=='trusted-runtime'||r.independentlyVerified!==true||
      typeof r.receiptExpected!=='boolean'||!['missingSource','crossUserLeak','receiptPass','disagreement','drift'].every(k=>typeof r.flags?.[k]==='boolean')){invalid++;continue;}
   ids.add(r.eventId);
   missingSource+=Number(r.flags.missingSource);crossUserLeak+=Number(r.flags.crossUserLeak);
   disagreement+=Number(r.flags.disagreement);drift+=Number(r.flags.drift);
   if(r.receiptExpected){receiptExpected++;receiptPass+=Number(r.flags.receiptPass)}
 }
 const n=records.length;
 const previous=stage==='A'||(previousStageProof?.tenantId===tenantId&&
   previousStageProof.stage===stages[stages.indexOf(stage)-1]&&
   previousStageProof.issuer==='trusted-runtime'&&previousStageProof.independentlyVerified===true&&
   previousStageProof.eligible===true&&id(previousStageProof.auditEventId));
 const owner=stage!=='C'||(ownerReviewProof?.tenantId===tenantId&&ownerReviewProof.stage==='C'&&
   ownerReviewProof.issuer==='trusted-runtime'&&ownerReviewProof.authenticatedOwner===true&&
   ownerReviewProof.approved===true&&id(ownerReviewProof.auditEventId));
 const metrics={runs:n,validRuns:ids.size,invalid,missingSource,crossUserLeak,
    receiptExpected,receiptPass,receiptPassRate:receiptExpected?receiptPass/receiptExpected:null,
    disagreement,disagreementRate:n?disagreement/n:null,drift};
 const eligible=invalid===0&&ids.size>=policy.minimumRuns&&receiptExpected>0&&
   metrics.receiptPassRate>=policy.minimumReceiptPass&&missingSource<=policy.maximumMissingSource&&
   crossUserLeak<=policy.maximumCrossUserLeak&&drift<=policy.maximumDrift&&
   metrics.disagreementRate<=policy.maximumDisagreement&&
   previous&&owner;
 return {eligible,scope:stage==='A'?'fixture-only':'staging-review-only',stage,metrics,dispatchEnabled:false,
   reason:eligible?'ELIGIBLE_FOR_NEXT_REVIEW':'EVIDENCE_OR_THRESHOLD_NOT_MET'};
}
