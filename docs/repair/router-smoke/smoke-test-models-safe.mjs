#!/usr/bin/env node
// Safe offline replacement for audit/preflight while no hard-zero cost entitlement exists.
// Does NOT read process.env, does NOT fetch, does NOT produce or execute SQL, and never activates agents.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const EXPECTED=['neo','oracle','trinity_anderson','jericho','muse','switch','tank','agent_smith','niobe','morpheus','basterix'];
const HUMAN='basterix';
const EXPECTED_AI=EXPECTED.filter(id=>id!==HUMAN);
const stages=['live_test_a_chat','live_test_b_tool','live_test_c_handoff'];
const aliases={anderson:'trinity_anderson',smith:'agent_smith',naobi:'niobe',orfeus:'morpheus',orpheus:'morpheus'};
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const nonempty=x=>record(x)&&Object.keys(x).length>0;
const label=x=>typeof x==='string'&&/^[a-zA-Z0-9._:/@+-]{1,160}$/.test(x);
const canonical=x=>{if(typeof x!=='string')return null;const t=x.toLowerCase().replace(/[- ]/g,'_');return aliases[t]||t};
const fail=message=>{throw new Error(message)};
const exactHosts={
 openai:'api.openai.com',anthropic:'api.anthropic.com',google_gemini:'generativelanguage.googleapis.com',
 cloudflare_workers_ai:'api.cloudflare.com',openrouter:'openrouter.ai',elevenlabs:'api.elevenlabs.io',
 runway:'api.dev.runwayml.com',fal:'fal.run'
};
function validateLegacyProvider(key,p){
 if(!label(key)||!record(p))fail('invalid provider definition');
 if(p.base_url!==undefined){let u;try{u=new URL(p.base_url)}catch{fail('invalid provider URL')}
   if(!Object.hasOwn(exactHosts,key)||u.protocol!=='https:'||u.hostname!==exactHosts[key]||u.port||u.username||u.password||u.search||u.hash)fail('untrusted provider endpoint');
 }
 // auth_env never read even for known hosts, no requests are made in this offline candidate.
}
export function normalizeRouter(raw){
 if(!record(raw))fail('router must be an object');
 const oldKeys=['providers','models_registry','agents','routes'],newKeys=['models','roles'];
 const hasOld=oldKeys.some(k=>Object.hasOwn(raw,k)),hasNew=newKeys.some(k=>Object.hasOwn(raw,k));
 if(hasOld===hasNew)fail('unknown, empty or ambiguous router shape');
 const format=hasOld?'legacy-models-registry-v1':'normalized-roles-models-v1';
 const models=new Map(),agents=new Map();
 function addAgent(id,refs,authority){const k=canonical(id);if(!EXPECTED.includes(k)||agents.has(k))fail('unexpected or duplicate role ID');if(!Array.isArray(refs))fail('invalid route references');if(k===HUMAN){if(authority!=='HUMAN_ONLY'||refs.length)fail('Ring 0 must be human only with no model references');agents.set(k,[]);return;}if(authority==='HUMAN_ONLY'||!refs.length||refs.some(x=>!label(x)||!models.has(x)))fail('empty or unknown AI route model reference');agents.set(k,[...new Set(refs)]);}
 if(hasOld){
  if(oldKeys.some(k=>!nonempty(raw[k])))fail('legacy router requires four nonempty sections');
  for(const [k,v] of Object.entries(raw.providers))validateLegacyProvider(k,v);
  for(const [k,v] of Object.entries(raw.models_registry)){
   if(!label(k)||!record(v)||!label(v.provider)||!Object.hasOwn(raw.providers,v.provider)||!label(v.api_id))fail('invalid legacy model definition');
   models.set(k,{provider:v.provider,slug:v.api_id,blocked:true});
  }
  const deprecated=new Set();
  for(const d of Array.isArray(raw.deprecated_do_not_use)?raw.deprecated_do_not_use:[])if(record(d)&&typeof d.id==='string')deprecated.add(d.id);
  for(const [k,v] of Object.entries(raw.routes)){
   if(!label(k)||!record(v)||!label(v.primary)||!models.has(v.primary)||!Array.isArray(v.fallbacks??[]))fail('invalid legacy route');
   for(const ref of [v.primary,...(v.fallbacks||[])])if(!models.has(ref)||deprecated.has(ref)||deprecated.has(models.get(ref)?.slug))fail('unknown or deprecated legacy route target');
  }
  for(const [k,v] of Object.entries(raw.agents)){
   if(canonical(k)===HUMAN){if(!record(v)||v.authority!=='HUMAN_ONLY'||Object.hasOwn(v,'route')||Object.hasOwn(v,'override_primary'))fail('Ring 0 must be human only without a legacy model route');addAgent(k,[],v.authority);continue;}
   if(!record(v)||!label(v.route)||!Object.hasOwn(raw.routes,v.route))fail('legacy agent route missing');
   const route=raw.routes[v.route],refs=[route.primary,...(route.fallbacks||[])];
   if(v.override_primary!==undefined){if(!label(v.override_primary)||deprecated.has(v.override_primary)||deprecated.has(models.get(v.override_primary)?.slug))fail('invalid legacy override');refs.push(v.override_primary)}
   addAgent(k,refs,v.authority);
  }
 }else{
  if(newKeys.some(k=>!nonempty(raw[k]))||typeof raw.version!=='string'||!record(raw.policy))fail('normalized router requires version, policy and nonempty models/roles');
  for(const [k,v] of Object.entries(raw.models)){
   if(!label(k)||!record(v)||!label(v.provider))fail('invalid normalized model definition');
   // Some requested entries intentionally have unverified/null slugs. Keep blocked only.
   if(!label(v.api_slug)&&!(v.enabled===false&&v.current_entitlement_verified===false))fail('active model without exact slug');
   models.set(k,{provider:v.provider,slug:label(v.api_slug)?v.api_slug:null,blocked:true});
  }
  const denied=new Set(Array.isArray(raw.deny_requested_deprecated)?raw.deny_requested_deprecated:[]);
  for(const [k,v] of Object.entries(raw.roles)){
   if(!record(v)||!Array.isArray(v.requested)||!Array.isArray(v.pilot_candidate))fail('invalid normalized role');
   const refs=[...v.requested,...v.pilot_candidate];
   if(refs.some(ref=>denied.has(ref)||denied.has(models.get(ref)?.slug)))fail('deprecated normalized route target');
   addAgent(k,refs,v.authority);
  }
 }
 if(agents.size!==EXPECTED.length||EXPECTED.some(k=>!agents.has(k)))fail('exactly 11 reviewed role IDs required, including human Ring 0');
 return {format,models,agents};
}
function receiptRows(raw){if(Array.isArray(raw)){if(raw.length>0&&raw.every(x=>record(x)&&Array.isArray(x.results)))return raw.flatMap(x=>x.results);return raw}if(record(raw)&&Array.isArray(raw.receipts))return raw.receipts;if(record(raw)&&Array.isArray(raw.results))return raw.results;fail('receipt export shape invalid')}
const sha=/^sha256:[0-9a-f]{64}$/i;
const objectHash=/^[0-9a-f]{40,64}$/i;
const identifier=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
function structurallyComplete(r){
 if(!record(r)||r.environment!=='staging'||!stages.includes(r.check_type)||r.success!==1||r.dry_run!==false||!(r.is_simulation===0||r.is_simulation===false)||r.result_kind!=='actual'||r.status!=='OK')return false;
 if(!identifier(r.trace_id)||!identifier(r.event_id)||!identifier(r.receipt_id)||!sha.test(r.artifact_path_or_hash||'')||!objectHash.test(r.commit_hash||'')||!identifier(r.deployment_id)||r.cost_eur!==0)return false;
 const when=Date.parse(r.tested_at_utc);return typeof r.tested_at_utc==='string'&&Number.isFinite(when)&&when<=Date.now()+60000;
}
export function reviewReceipts(router,raw){
 const rows=receiptRows(raw);if(rows.length>10000)fail('too many receipt rows');
 const eventCounts=new Map(),receiptCounts=new Map();
 for(const r of rows)if(record(r)){if(typeof r.event_id==='string')eventCounts.set(r.event_id,(eventCounts.get(r.event_id)||0)+1);if(typeof r.receipt_id==='string')receiptCounts.set(r.receipt_id,(receiptCounts.get(r.receipt_id)||0)+1)}
 const matrix=EXPECTED_AI.map(agent=>{
  const accepted=rows.filter(r=>structurallyComplete(r)&&canonical(r.agent_id)===agent&&eventCounts.get(r.event_id)===1&&receiptCounts.get(r.receipt_id)===1);
  const gates=stages.filter(s=>accepted.some(r=>r.check_type===s)),missing=stages.filter(s=>!gates.includes(s));
  return {agent_id:agent,structural_gates:gates,missing_gates:missing,activation_status:missing.length?'BLOCKED_MISSING_OR_INVALID_RECEIPTS':'BLOCKED_EXTERNAL_EVIDENCE_VERIFICATION_REQUIRED'};
 });
 // A local JSON export can be edited. Structural completeness is NEVER proof of actual events.
 return {expectedRoles:EXPECTED.length,expectedAgents:EXPECTED_AI.length,humanAuthority:{role_id:HUMAN,authority:'HUMAN_ONLY',ai_activation_applicable:false},structurallyCompleteAgents:matrix.filter(x=>x.missing_gates.length===0).length,
  independentLiveVerification:false,readyToActivate:0,status:'BLOCKED',matrix};
}
function parseArgs(argv){const args={router:'models.router.json',mode:'offline',env:'staging',strict:false,help:false};
 for(const a of argv){if(a==='--help'||a==='-h')args.help=true;else if(a==='--strict')args.strict=true;else if(a.startsWith('--router='))args.router=a.slice(9);else if(a.startsWith('--mode='))args.mode=a.slice(7);else if(a.startsWith('--env='))args.env=a.slice(6);else if(a.startsWith('--check-activation='))args.receipts=a.slice(19);else if(a.startsWith('--out='))args.out=a.slice(6);else fail('unsupported option in offline mode');}return args;}
function readJSON(file){const st=fs.statSync(file);if(!st.isFile()||st.size>2*1024*1024)fail('input file invalid or too large');return JSON.parse(fs.readFileSync(file,'utf8'));}
export function run(argv){
 const a=parseArgs(argv);if(a.help){console.log('Offline safety check only: --router=<file> --mode=offline --check-activation=<receipt export> --strict --out=<new file>. Catalog/live/production/SQL disabled.');return 0}
 if(a.mode!=='offline'||a.env!=='staging')fail('live/catalog/production unavailable: zero-cost entitlement not verified');
 const router=normalizeRouter(readJSON(a.router));
 const review=a.receipts?reviewReceipts(router,readJSON(a.receipts)):null;
 const report={status:'BLOCKED',scope:'static-router-validation-only',format:router.format,models:router.models.size,roles:router.agents.size,agents:EXPECTED_AI.length,humanAuthority:'HUMAN_ONLY',catalogCalls:0,modelCalls:0,activation:review||null,liveVerified:false,readyToActivate:0};
 if(a.out)fs.writeFileSync(a.out,JSON.stringify(report,null,2)+'\n',{encoding:'utf8',flag:'wx'});
 console.log(JSON.stringify(report,null,2));return a.strict||a.receipts?2:0;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){try{process.exitCode=run(process.argv.slice(2))}catch(e){console.error('BLOCKED:',e.message);process.exitCode=1}}
