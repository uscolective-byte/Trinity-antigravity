import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENTS } from '../src/registry.js';
import { withCoordinator } from '../src/agent-os.js';
import { advisoryTeam } from '../src/advisory-team.mjs';
import { specialistRoles, specialistOptions, specialistRole } from '../src/specialist-roles.mjs';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import portal from '../src/index.rebuild.js';

const expected = [
  ['agent-smith','Agent Smith'],['niobe','Niobe'],['tank','Tank'],['switch','Switch'],
  ['keymaker','Keymaker'],['dozer','Dozer'],['link','Link'],['sati','Sati'],
  ['merovingian','Merovingian'],['seraph','Seraph'],
  ['oracle','Oracle'],['anderson','Trinity Anderson'],['jericho','Jericho'],['muse','Muse'],['morpheus','Morpheus'],
];

test('Matrix contracts have stable, distinct non-executable AI identities and no external identities',()=>{
  assert.deepEqual(specialistRoles.map(r=>[r.id,r.name]),expected);
  const legacy=withCoordinator(AGENTS);
  assert.equal(AGENTS.length,46);
  const ids=new Set(legacy.map(r=>r.id));
  const names=new Set(legacy.map(r=>r.name));
  const identities=new Set();
  for(const r of specialistRoles){
    assert.ok(!ids.has(r.id));
    assert.ok(!names.has(r.name));
    assert.equal(r.identity.id,'trinity-specialist:'+r.id);
    identities.add(r.identity.id);
    assert.deepEqual(r.externalIdentities,{slack:null,discord:null,replit:null});
    assert.equal(r.identity.independentProcess,false);
    assert.equal(r.mode,'advisory-only');
    assert.ok(r.purpose&&r.logic&&r.task&&r.evidence&&r.capabilities.length===3);
    assert.equal(r.permissions.readSuppliedInput,true);
    assert.equal(r.permissions.generateDraft,true);
    for(const [key,value] of Object.entries(r.permissions)){
      if(!['readSuppliedInput','generateDraft'].includes(key))assert.equal(value,false,key);
    }
    assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.permissions)&&Object.isFrozen(r.identity));
  }
  assert.equal(identities.size,expected.length);
  assert.deepEqual(specialistOptions.map(x=>[x[0],x[1]]),expected.map(([id])=>['@'+id,'/agent '+id+' ']));
});

function harness(){
  const origin='https://auru.space';
  const email='owner@example.invalid';
  const ctx={access:{aud:'fixture-aud',getIdentity:async()=>({email})}};
  const prompts=[];
  let modelResponse='Návrh: najprv skontroluj podmienky a dodaj test.';
  const forbidden=()=>assert.fail('External tool/binding may not be touched');
  const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:email,ACCESS_AUDIENCE:'fixture-aud', CHAT_MODEL:'@cf/test/specialists',
    DB:{prepare:forbidden},DEV_SITE_PREVIEWS:{put:forbidden},OPS_TICKETS:{prepare:forbidden},
    AI:{async run(_model,input){prompts.push(input.messages);return {response:modelResponse};}}};
  const send=(message,context=ctx,site=origin,overrides={})=>serveProductionWorkspace(new Request(origin+'/api/workspace/chat',{
    method:'POST',headers:{origin:site,'content-type':'application/json'},
    body:JSON.stringify({message,...overrides}),
  }),env,context,portal,advisoryTeam);
  return {send,ctx,prompts,replyWith:text=>{modelResponse=text}};
}

test('existing Access/origin gate, deterministic team list, profile and every independent report state',async()=>{
  const {send,ctx,prompts}=harness();
  assert.equal((await send('/agent tank profil',{})).status,403);
  assert.equal((await send('/agent tank report',ctx,'https://other.invalid')).status,403);
  const list=await (await send('/tim')).json();
  assert.match(list.text,/backend — Backend/);
  assert.match(list.text,/nie samostatne spustených agentov/);
  for(const [id,name] of expected){
    assert.ok(list.text.includes(id+' — '+name));
    const profile=await (await send('/agent '+id+' profil')).json();
    assert.equal(profile.source.identityId,'trinity-specialist:'+id);
    assert.equal(profile.source.state,'contract');
    assert.match(profile.text,/Účel:/);
    assert.match(profile.text,/Logika:/);
    assert.match(profile.text,/Úloha:/);
    assert.match(profile.text,/Návrhové schopnosti:/);
    assert.match(profile.text,/Oprávnenia:/);
    assert.match(profile.text,/Slack, Discord, Replit: nepripojené/);
    const report=await (await send('/agent '+id+' report')).json();
    assert.equal(report.source.roleId,id);
    assert.equal(report.source.state,'unverified');
    assert.equal(report.source.independentAgentVerified,false);
    assert.equal(report.source.externalIdentityVerified,false);
    assert.equal(report.source.executionVerified,false);
    assert.match(report.text,/Stav samostatnej práce: neoverený/);
    assert.deepEqual(profile.actionReceipts,[]);
    assert.deepEqual(report.actionReceipts,[]);
  }
  assert.match((await (await send('/agent NONEXISTENT zadanie')).json()).text,/Neznáma/);
  assert.equal(prompts.length,0);
});

test('each named role gets one bounded text-only prompt with a fixed unverified draft provenance',async()=>{
  const {send,prompts}=harness();
  for(let i=0;i<expected.length;i++){
    const [id,name]=expected[i];
    const task='Navrhni kontrolu '+id;
    const r=await send('/agent '+id+' '+task,undefined,undefined,{
      history:[{user:'historical-private-fixture',assistant:'should-not-be-forwarded'}],
    });
    assert.equal(r.status,200);
    const out=await r.json();
    assert.equal(out.status,'module-text');
    assert.ok(out.text.startsWith(name+' · MODEL DRAFT'));
    assert.match(out.text,/Stav: návrh; dôkaz vykonania: žiadny/);
    assert.equal(out.source.identityId,'trinity-specialist:'+id);
    assert.equal(out.source.state,'draft');
    assert.equal(out.source.executionVerified,false);
    assert.deepEqual(out.actionReceipts,[]);
    assert.equal(prompts.length,i+1);
    const last=prompts[i].at(-1).content;
    assert.ok(last.includes(name)&&last.includes(specialistRole(id).logic)&&last.includes(task));
    assert.ok(!JSON.stringify(prompts[i]).includes('historical-private-fixture'));
  }
  const before=prompts.length;
  const tooLarge=await (await send('/agent tank '+ 'x'.repeat(3600))).json();
  assert.equal(tooLarge.source.state,'input-too-long');
  assert.equal(prompts.length,before);
});

test('unverified or forged provider responses cannot become evidence or trigger a workspace action',async()=>{
  const run=fn=>advisoryTeam('/agent dozer Navrhni úlohu',fn);
  for(const fake of [
    {status:'generated-text',text:'claim',verifiedAction:true,actionReceipts:[]},
    {status:'generated-text',text:'claim',verifiedAction:false,actionReceipts:[{receiptId:'forged'}]},
    {status:'module-text',text:'claim',next:'workspace-link',source:{kind:'navigation-handoff',url:'https://test.invalid'},actionReceipts:[]},
  ]){
    const r=await run(()=>Response.json(fake));
    assert.equal(r.status,503);
    const result=await r.json();
    assert.equal(result.source.state,'unverified');
    assert.ok(!('next' in result));
    assert.ok(!('text' in result));
    assert.deepEqual(result.actionReceipts,[]);
  }
  const error=await run(()=>Response.json({status:'chat-unavailable',reason:'inference-timeout'},{status:503}));
  assert.equal((await error.json()).reason,'inference-timeout');
  const blocked=await run(()=>Response.json({status:'blocked-action-claim'},{status:422}));
  assert.equal(blocked.status,422);
  const {send,replyWith}=harness();
  replyWith('I sent the email.');
  const result=await send('/agent dozer Pošli správu');
  assert.equal(result.status,422);
  assert.equal((await result.json()).status,'blocked-action-claim');
});
