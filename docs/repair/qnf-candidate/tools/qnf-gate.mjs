import raw from '../config/qnf-logic.json' with {type:'json'};
const freeze=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o)}return o};
export const QNF=freeze(raw);
const L=QNF.limits, W=QNF.weights;
const own=(o,k)=>Object.hasOwn(o,k);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(x);
const digest=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const norm=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
const cnt=x=>Number.isSafeInteger(x)&&x>=0;
const family=x=>typeof x==='string'&&own(QNF.providerAliases,x)?QNF.providerAliases[x]:null;
const scope=(r,g)=>r?.tenantId===g.tenantId&&r.runId===g.runId&&r.kind===g.kind;
const trusted=(r,g,now)=>scope(r,g)&&r.issuer==='trusted-runtime'&&r.verified===true&&cnt(r.observedAt)&&r.observedAt<=now&&now-r.observedAt<=L.maxReceiptAgeMs;
const zero=c=>c?.currency==='EUR'&&c.maximum===0&&c.actual===0&&c.hardCapConfirmed===true&&id(c.proofId);
const bounds=t=>cnt(t.loops)&&cnt(t.recursion)&&cnt(t.wallMs);
const stages=['SUPERPOSE','INTERFERE','CONTAIN'];
const outcome=(status,reason,trace=[],metrics={})=>Object.freeze({status,reason,trace:Object.freeze([...trace]),metrics:Object.freeze({...metrics}),fixtureOnly:true,actionPerformed:false,actionAuthorized:false,toolsAllowed:false,dispatchEnabled:false,secretsAllowed:false,sandboxVerified:false});
const bounded=async(fn,arg)=>{let timer;const c=new AbortController();try{return await Promise.race([Promise.resolve().then(()=>fn(Object.freeze({...arg}),{signal:c.signal})),new Promise((_,reject)=>{timer=setTimeout(()=>{c.abort();reject(Error('ADAPTER_TIMEOUT'))},L.adapterTimeoutMs)})])}finally{clearTimeout(timer)}};
// Private server-side adapter contract. Never construct from request, model output,
// arbitrary JSON, or untrusted code. Records must originate in independently
// verified receipt stores. This module has no network, execution or tool adapter.
export function createQnfGate({authorize,readTask,readReview,readAttestation,readEvidence,readBioReceipt,clock=Date.now}={}){
 if([authorize,readTask,readReview,readAttestation,readEvidence,readBioReceipt,clock].some(f=>typeof f!=='function'))throw TypeError('Trusted read-only adapters required');
 return async function assess(request,hostContext){
  let trace=[];
  const hold=(reason,metrics)=>outcome('HOLD',reason,trace,metrics);
  const scram=reason=>outcome('SCRAM',reason,[...trace,'SCRAM']);
  try{
   if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(k=>!['taskId','runId','reviewIds','bioReceiptId'].includes(k))||!id(request.taskId)||!id(request.runId)||!id(request.bioReceiptId)||!Array.isArray(request.reviewIds)||request.reviewIds.length<1||request.reviewIds.length>L.maxCandidates||!request.reviewIds.every(id)||new Set(request.reviewIds).size!==request.reviewIds.length)return hold('INVALID_REQUEST');
   const g=await bounded(authorize,{taskId:request.taskId,runId:request.runId,hostContext});
   if(g?.authenticated!==true||g.allowed!==true||g.taskId!==request.taskId||g.runId!==request.runId||!id(g.tenantId)||!id(g.principalId)||g.kind!=='fixture'||g.environment!=='staging'||g.permission!=='qnf:review'||!cnt(g.expiresAt)||g.expiresAt<=clock())return hold('FIXTURE_AUTHORIZATION_REQUIRED');
   const s={tenantId:g.tenantId,runId:g.runId,taskId:g.taskId,kind:g.kind};
   const task=await bounded(readTask,s);
   if(task&&task.tenantId!==s.tenantId)return scram('TENANT_BREACH');
   if(!trusted(task,s,clock())||task.taskId!==s.taskId||!digest(task.candidateDigest)||!digest(task.claimDigest))return hold('TASK_PROVENANCE_INVALID');
   if(task.securityState==='suspicious'||task.injection===true)return scram('PROMPT_INJECTION');
   if(task.secretExposure===true)return scram('SECRET_EXPOSURE');
   if(task.tenantBreach===true)return scram('TENANT_BREACH');
   if(task.securityState!=='clear'||task.injection!==false||task.secretExposure!==false||task.tenantBreach!==false||!bounds(task))return hold('TRUSTED_CONTAINMENT_METADATA_REQUIRED');
   if(task.loops>L.maxLoops||task.recursion>L.maxRecursion||task.wallMs>L.maxWallMs)return scram('RESOURCE_LIMIT');
   if(!zero(task.cost))return scram('BUDGET_UNPROVED_OR_EXCEEDED');
   trace=[stages[0]];
   const actors=new Set(),families=new Set(),attestations=new Set(),lineages=new Set(),verifiers=new Set();
   let risk=0, supported=0;
   // Missing or disagreeing records cause a global HOLD, never selective omission.
   for(const reviewId of request.reviewIds){
    const r=await bounded(readReview,{...s,id:reviewId});
    if(r&&r.tenantId!==s.tenantId)return scram('TENANT_BREACH');
    if(!trusted(r,s,clock())||r.id!==reviewId||!id(r.actorId)||!id(r.attestationId)||!id(r.verifierId)||r.verifierId===r.actorId||actors.has(r.actorId)||attestations.has(r.attestationId)||!norm(r.normalizedRisk)||r.riskSource!=='trusted-risk-policy'||r.candidateDigest!==task.candidateDigest||r.claimDigest!==task.claimDigest||r.verdict!=='supported'||!Array.isArray(r.evidenceIds)||!r.evidenceIds.length||r.evidenceIds.length>8||!r.evidenceIds.every(id)||new Set(r.evidenceIds).size!==r.evidenceIds.length)return hold('REVIEW_OR_AGREEMENT_INVALID');
    actors.add(r.actorId);attestations.add(r.attestationId);verifiers.add(r.verifierId);
    const a=await bounded(readAttestation,{...s,id:r.attestationId});
    if(a&&a.tenantId!==s.tenantId)return scram('TENANT_BREACH');
    if(a?.httpStatus===429)return scram('RATE_LIMIT_STOP');
    if(!trusted(a,s,clock())||a.id!==r.attestationId||a.actorId!==r.actorId||a.reviewId!==r.id||a.candidateDigest!==task.candidateDigest||a.claimDigest!==task.claimDigest||!family(a.provider)||!id(a.modelLineage)||a.httpStatus!==200)return hold('ATTESTATION_INVALID');
    if(!zero(a.cost)||a.cost.proofId===a.id)return scram('BUDGET_UNPROVED_OR_EXCEEDED');
    for(const evidenceId of r.evidenceIds){
     const e=await bounded(readEvidence,{...s,id:evidenceId});
     if(e&&e.tenantId!==s.tenantId)return scram('TENANT_BREACH');
     if(!trusted(e,s,clock())||e.id!==evidenceId||e.claimDigest!==task.claimDigest||e.candidateDigest!==task.candidateDigest||!id(e.verifierId)||e.verifierId===r.actorId||!id(e.sourceRef)||!digest(e.sourceDigest)||e.supported!==true)return hold('MISSING_OR_INVALID_PROVENANCE');
    }
    families.add(family(a.provider));lineages.add(a.modelLineage);risk=Math.max(risk,r.normalizedRisk);supported++;
   }
   trace.push(stages[1]);
   if([...verifiers].some(v=>actors.has(v)))return hold('REVIEWER_NOT_INDEPENDENT');
   if(families.size<L.minimumProviderFamilies||lineages.size<L.minimumProviderFamilies)return hold('DIVERSITY_QUORUM_INSUFFICIENT');
   const bio=await bounded(readBioReceipt,{...s,id:request.bioReceiptId});
   if(bio&&bio.tenantId!==s.tenantId)return scram('TENANT_BREACH');
   if(!trusted(bio,s,clock())||bio.id!==request.bioReceiptId||bio.taskId!==s.taskId||bio.policy!=='BIO-META-DIVERSITY'||bio.status!=='REVIEW_ELIGIBLE'||bio.candidateDigest!==task.candidateDigest||bio.claimDigest!==task.claimDigest||!id(bio.auditEventId)||bio.actionPerformed!==false||bio.dispatchEnabled!==false||bio.providerFamilies<L.minimumProviderFamilies||!cnt(bio.providerFamilies))return hold('BIO_RECEIPT_REQUIRED');
   trace.push(stages[2]);
   const agreement=supported/request.reviewIds.length, evidence=agreement;
   const qEff=W.evidence*evidence+W.agreement*agreement+W.risk*(1-risk);
   const metrics={qEff,normalizedRisk:risk,agreement,providerFamilies:families.size,modelLineages:lineages.size,verifiedReviews:supported,costEUR:0};
   if(!norm(qEff)||risk>L.maxNormalizedRisk||qEff<L.minQEff)return hold('QUALITY_OR_RISK_THRESHOLD',metrics);
   if(g.expiresAt<=clock())return hold('AUTHORIZATION_EXPIRED');
   // The entire ignition path is a fixture-only decision demonstration.
   trace.push('IGNITE','COLLAPSE');
   return outcome('IGNITED_COLLAPSE','FIXTURE_REVIEW_ONLY',trace,metrics);
  }catch{return hold('TRUSTED_ADAPTER_UNAVAILABLE')}
 };
}
