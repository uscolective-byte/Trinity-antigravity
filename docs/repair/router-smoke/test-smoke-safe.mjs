import assert from 'node:assert/strict';import {test} from 'node:test';import {readFile} from 'node:fs/promises';import {normalizeRouter,reviewReceipts} from './smoke-test-models-safe.mjs';
const ids=['neo','oracle','trinity_anderson','jericho','muse','switch','tank','agent_smith','niobe','morpheus','basterix'];
const aiIds=ids.filter(id=>id!=='basterix');
function legacy(){return{providers:{openai:{base_url:'https://api.openai.com/v1',auth_env:'FIXTURE_VALUE'}},models_registry:{m:{provider:'openai',api_id:'fixture'}},routes:{one:{primary:'m',fallbacks:[]}},agents:Object.fromEntries(ids.map(k=>[k,k==='basterix'?{authority:'HUMAN_ONLY'}:{route:'one'}]))}}
const normalized=JSON.parse(await readFile(process.env.TRINITY_ROUTER_CANDIDATE,'utf8'));
test('real normalized router parses and retains 10 AI roles plus human Ring 0',()=>{const r=normalizeRouter(normalized);assert.equal(r.agents.size,11);assert.equal(r.models.size,50);assert.deepEqual(r.agents.get('basterix'),[]);assert.equal(r.format,'normalized-roles-models-v1')});
test('legacy shape parses',()=>assert.equal(normalizeRouter(legacy()).agents.size,11));
test('empty/mixed shapes rejected',()=>{assert.throws(()=>normalizeRouter({}));assert.throws(()=>normalizeRouter({...legacy(),models:{}}));assert.throws(()=>normalizeRouter({...legacy(),agents:{}}))});
test('missing expected agent rejected',()=>{const r=legacy();delete r.agents.neo;assert.throws(()=>normalizeRouter(r))});
test('duplicate alias rejected',()=>{const r=legacy();r.agents.anderson={route:'one'};assert.throws(()=>normalizeRouter(r))});
test('unknown/untrusted endpoint rejected',()=>{const r=legacy();r.providers.openai.base_url='https://api.openai.com.example.test/v1';assert.throws(()=>normalizeRouter(r))});
test('deprecated route rejected',()=>{const r=legacy();r.deprecated_do_not_use=[{id:'m'}];assert.throws(()=>normalizeRouter(r))});
test('unknown model rejected',()=>{const r=legacy();r.routes.one.primary='missing';assert.throws(()=>normalizeRouter(r))});
test('no rows remains blocked',()=>{const r=reviewReceipts(normalizeRouter(legacy()),[]);assert.equal(r.expectedAgents,10);assert.equal(r.expectedRoles,11);assert.equal(r.humanAuthority.ai_activation_applicable,false);assert.equal(r.readyToActivate,0);assert.equal(r.structurallyCompleteAgents,0)});
const stages=['live_test_a_chat','live_test_b_tool','live_test_c_handoff'];
const synthetic=aiIds.flatMap((agent_id,i)=>stages.map((check_type,j)=>({agent_id,check_type,environment:'staging',success:1,dry_run:false,is_simulation:false,result_kind:'actual',status:'OK',trace_id:'trace_fixture_'+i+'_'+j+'0000',event_id:'event_fixture_'+i+'_'+j+'0000',receipt_id:'receipt_fixture_'+i+'_'+j+'0000',artifact_path_or_hash:'sha256:'+'1'.repeat(64),commit_hash:'a'.repeat(40),deployment_id:'deploy_fixture_00000',cost_eur:0,tested_at_utc:new Date().toISOString()})));
test('10 synthetic complete AI evidence structures NEVER activate',()=>{const r=reviewReceipts(normalizeRouter(legacy()),synthetic);assert.equal(r.structurallyCompleteAgents,10);assert.equal(r.readyToActivate,0);assert.equal(r.independentLiveVerification,false)});
test('missing explicit environment rejected',()=>{const rows=structuredClone(synthetic);delete rows[0].environment;assert.equal(reviewReceipts(normalizeRouter(legacy()),rows).structurallyCompleteAgents,9)});
test('missing trace rejected',()=>{const rows=structuredClone(synthetic);delete rows[0].trace_id;assert.equal(reviewReceipts(normalizeRouter(legacy()),rows).structurallyCompleteAgents,9)});
test('duplicate event rejected',()=>{const rows=structuredClone(synthetic);rows[0].event_id=rows[3].event_id;assert.equal(reviewReceipts(normalizeRouter(legacy()),rows).structurallyCompleteAgents,8)});
test('simulated evidence rejected',()=>{const rows=structuredClone(synthetic);rows[0].is_simulation=true;assert.equal(reviewReceipts(normalizeRouter(legacy()),rows).structurallyCompleteAgents,9)});
test('flag-only evidence rejected',()=>{const rows=ids.flatMap(agent_id=>stages.map(check_type=>({agent_id,check_type,success:1})));assert.equal(reviewReceipts(normalizeRouter(legacy()),rows).structurallyCompleteAgents,0)});

test('Ring 0 rejects forged model assignment in current and legacy configs',()=>{const r=legacy();r.agents.basterix={route:'one'};assert.throws(()=>normalizeRouter(r),/human only/);const n=structuredClone(normalized);n.roles.basterix.requested=['granite-4.0-h-micro'];assert.throws(()=>normalizeRouter(n),/human only/)});
test('fabricated Ring 0 A/B/C rows do not count as an AI or actual authorization',()=>{const rows=structuredClone(synthetic);for(let i=0;i<3;i++){rows.push({...rows[i],agent_id:'basterix',event_id:'human_fixture_event_'+i,receipt_id:'human_fixture_receipt_'+i})}const r=reviewReceipts(normalizeRouter(legacy()),rows);assert.equal(r.expectedAgents,10);assert.equal(r.structurallyCompleteAgents,10);assert.equal(r.matrix.some(x=>x.agent_id==='basterix'),false);assert.equal(r.readyToActivate,0);});
