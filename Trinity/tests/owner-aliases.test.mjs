import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import portal from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {portalOwnerSessionKind,portalOwnerProfileStorageScope,verifyRebuildAccess} from '../src/rebuild-access.js';
import {createOpsTicket} from '../src/rebuild-ops-tickets.mjs';
import {ownerGateway} from '../src/owner-gateway.mjs';
import {isOwnerEmail} from '../src/security.js';

// Read deployment configuration without duplicating personal addresses into tests.
const cfg=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
const primary=cfg.vars.TRINITY_OWNER_EMAIL;
const aliases=cfg.vars.ACCESS_OWNER_ALIASES.split(',');
const env={TRINITY_UNIFIED_CORE:'true',REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'alias-test',ACCESS_OWNER_EMAIL:primary,
  ACCESS_ADDITIONAL_OWNERS:cfg.vars.ACCESS_ADDITIONAL_OWNERS,ACCESS_OWNER_ALIASES:cfg.vars.ACCESS_OWNER_ALIASES,
  CHAT_MODEL:'@cf/test/model',AI:{run:()=>assert.fail('explicit identity must not invoke inference')}};
const origin='https://auru.space';
const scope=email=>'access-portal:'+email;
const ctx=(email,aud=env.ACCESS_AUDIENCE)=>email?{access:{aud,getIdentity:async()=>({email})}}:{};
const dispatch=(path,email=primary,opts={},override={},context=ctx(email))=>serveProductionWorkspace(new Request(origin+path,opts),{...env,...override},context,portal);
const chat=(message,email=primary,override={},extra={},context=ctx(email))=>dispatch('/api/workspace/chat',email,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message,...extra})},override,context);
const schema=name=>readFileSync(new URL('../migrations-rebuild-ops/'+name,import.meta.url),'utf8');
function fixture(t){
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
  sql.exec(schema('0001_tickets.sql'));sql.exec(schema('0004_account_profiles.sql'));
  const db={prepare(s){const stmt=sql.prepare(s);return{bind(...v){return{first:async()=>stmt.get(...v),all:async()=>({results:stmt.all(...v)}),execute:()=>({success:true,results:stmt.columns().length?stmt.all(...v):(stmt.run(...v),[])})}}}},async batch(stmts){sql.exec('BEGIN');try{const out=stmts.map(s=>s.execute());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
  return {sql,db};
}
async function save(email,nickname,db,override={}){
  const get=await dispatch('/account/profile',email,{}, {OPS_TICKETS:db,...override});
  assert.equal(get.status,200);
  const html=await get.text(),token=html.match(/name="csrf" value="([a-f0-9]{64})"/u)?.[1];
  const headers={origin,'content-type':'application/x-www-form-urlencoded'};
  // The separate CSRF release binds its token to the raw login. Keep this
  // integration test compatible with both the approved base and that release.
  if(token)headers.cookie=get.headers.get('set-cookie').split(';')[0];
  return dispatch('/account/profile',email,{method:'POST',headers,body:new URLSearchParams({operation:'save',nickname,focus:'building',...(token?{csrf:token}:{})})},{OPS_TICKETS:db,...override});
}

test('exact configured five share verified Owner UI and bounded coding, no identity inferred from request content',async()=>{
  assert.equal(new Set(aliases).size,5);assert.equal(aliases.length,5);
  assert.equal(aliases[0],primary);
  assert.deepEqual(new Set(cfg.vars.ACCESS_ADDITIONAL_OWNERS.split(',')),new Set(aliases.slice(1)));
  for(const email of aliases){
    const page=await dispatch('/workspace',email);assert.equal(page.status,200);
    assert.match(await page.text(),/data-workspace-tab="evolve"/);
    const id=await (await chat('Kto som ja?',email)).json();assert.match(id.text,/Si Basterix/);assert.deepEqual(id.actionReceipts,[]);
    assert.match(id.text,email===primary?/primárny účet/:/schválený prihlasovací účet/);
    const code=await chat('/coding',email);assert.equal(code.status,200);assert.equal((await code.json()).status,'module-text');
    let prompt;
    const answer=await chat('Explain a concept',email,{AI:{run:async(_,x)=>{prompt=x.messages[0].content;return {response:'A concept explained.'}}}});
    assert.equal(answer.status,200);
    assert.match(prompt,email===primary?/Server-verified primary project-owner session:/ : /Server-verified project-owner alias session:/);
    for(const address of aliases)assert.ok(!prompt.includes(address));
  }
  assert.equal((await chat('Kto som ja?','unknown@example.invalid')).status,403);
  assert.equal((await chat('Kto som ja?',null)).status,403);
  assert.equal((await chat('Kto som ja?',primary,{}, {}, ctx(primary,'wrong-aud'))).status,403);
  assert.equal((await chat('Kto som ja?',aliases[1],{}, {VERIFIED_FOUNDING_OWNER:true})).status,400);
  assert.equal((await dispatch('/workspace',null,{headers:{'cf-access-authenticated-user-email':primary}})).status,403);
});

test('shared profile preferences use one primary storage row; raw review ticket permissions remain login-specific',async t=>{
  const {db,sql}=fixture(t),override={OPS_TICKETS:db};
  assert.equal((await save(aliases[3],'Shared owner fixture',db)).status,303);
  assert.equal(sql.prepare('SELECT count(*) n FROM rebuild_account_profiles').get().n,1);
  const expected=createHash('sha256').update(JSON.stringify(['account-profile-v1',scope(primary)])).digest('hex');
  assert.equal(sql.prepare('SELECT scope_hash FROM rebuild_account_profiles').get().scope_hash,expected);
  for(const email of aliases){
    const p=await dispatch('/account/profile',email,{},override);assert.match(await p.text(),/Shared owner fixture/);
    assert.match((await (await chat('/profile',email,override)).json()).text,/Shared owner fixture/);
  }
  // Sharing preferences does not share the CSRF proof between login identities.
  const form=await dispatch('/account/profile',aliases[1],{},override);
  const token=(await form.text()).match(/name="csrf" value="([a-f0-9]{64})"/u)?.[1];
  assert.ok(token);
  const foreign=await dispatch('/account/profile',aliases[2],{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded',cookie:form.headers.get('set-cookie').split(';')[0]},body:new URLSearchParams({operation:'save',nickname:'Wrong login',focus:'all',csrf:token})},override);
  assert.equal(foreign.status,403);
  assert.equal((await foreign.json()).error,'csrf-token-invalid');
  assert.equal(sql.prepare('SELECT nickname FROM rebuild_account_profiles').get().nickname,'Shared owner fixture');
  const ticket=await createOpsTicket(db,scope(primary),'Owner private login ticket');
  await createOpsTicket(db,scope(aliases[1]),'Alias review only');
  const view=await dispatch('/academy/evolve',aliases[1],{},override);assert.equal(view.status,200);
  const html=await view.text();assert.match(html,/Alias review only/);assert.doesNotMatch(html,/Owner private login ticket/);
  const decision=await dispatch('/ops/tickets',aliases[1],{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({approvalId:ticket.approvalId,argsHash:ticket.argsHash,decision:'approved'})},override);
  assert.equal(decision.status,404);assert.equal(sql.prepare('SELECT status FROM rebuild_ops_tickets WHERE id=?').get(ticket.approvalId).status,'pending');
  // An admitted account without an explicit valid alias configuration is still isolated.
  const oldMode={...override,ACCESS_OWNER_ALIASES:undefined};
  assert.equal((await save(aliases[2],'Other profile fixture',db,oldMode)).status,303);
  assert.equal(sql.prepare('SELECT count(*) n FROM rebuild_account_profiles').get().n,2);
  assert.match((await (await chat('/profile',primary,override)).json()).text,/Shared owner fixture/);
  assert.match((await (await chat('/profile',aliases[2],oldMode)).json()).text,/Other profile fixture/);
});

test('missing, malformed, mismatched and duplicate alias config never promotes additional logins', async()=>{
  for(const value of [undefined,'',aliases.slice(0,4).join(','),aliases.concat('new@example.test').join(','),aliases.slice(0,4).concat(aliases[1]).join(','),aliases.slice(0,4).concat('not-an-email').join(','),aliases.slice(0,4).concat('unadmitted@example.invalid').join(',')]){
    const override={ACCESS_OWNER_ALIASES:value};
    assert.equal(portalOwnerSessionKind({...env,...override},scope(aliases[1])),null);
    assert.equal(portalOwnerProfileStorageScope({...env,...override},scope(aliases[1])),scope(aliases[1]));
    assert.equal(portalOwnerSessionKind({...env,...override},scope(primary)),'primary');
    assert.equal((await chat('/coding',aliases[1],override)).status,403);
    assert.equal((await dispatch('/academy/evolve',aliases[1],{},override)).status,404);
  }
  assert.equal(portalOwnerSessionKind({...env,ACCESS_ADDITIONAL_OWNERS:aliases.slice(1,4).join(',')},scope(aliases[1])),null);
  assert.equal(portalOwnerSessionKind({...env,REBUILD_MODE:'access-training'},scope(aliases[1])),null);
  assert.equal(portalOwnerSessionKind(env,scope('unknown@example.invalid')),null);
});

test('signed Access JWT admits alias only after valid issuer/audience/signature; forged email or token denied',async()=>{
  const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'alias-key',alg:'RS256'};
  const jwtEnv={...env,ACCESS_ISSUER:'https://fixture.cloudflareaccess.com'};
  const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const hdr=b64({alg:'RS256',kid:'alias-key'});
  const payload=email=>b64({email,iss:jwtEnv.ACCESS_ISSUER,aud:jwtEnv.ACCESS_AUDIENCE,exp:Math.floor(Date.now()/1000)+600});
  async function signed(email){const body=hdr+'.'+payload(email);return body+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(body))).toString('base64url');}
  const keys=async()=>Response.json({keys:[jwk]});
  for(const email of aliases){
    const token=await signed(email);let verified;
    assert.equal(await verifyRebuildAccess(new Request(origin,{headers:{'cf-access-jwt-assertion':token}}),jwtEnv,{},keys,(_source,e)=>verified=e),true);
    assert.equal(verified,email);assert.ok(portalOwnerSessionKind(jwtEnv,scope(verified)));
    const forged=hdr+'.'+payload(aliases.find(candidate=>candidate!==email))+'.'+token.split('.')[2];
    assert.equal(await verifyRebuildAccess(new Request(origin,{headers:{'cf-access-jwt-assertion':forged,'cf-access-authenticated-user-email':email}}),jwtEnv,{},keys),false);
  }
  const bad=await signed('unknown@example.invalid');assert.equal(await verifyRebuildAccess(new Request(origin,{headers:{'cf-access-jwt-assertion':bad}}),jwtEnv,{},keys),false);
});


test('Access alias grant does not grant legacy owner sessions or external connector actions',async()=>{
  const legacyEnv={...cfg.vars,...env};
  const newAlias=aliases.find(email=>!isOwnerEmail(legacyEnv,email));
  assert.ok(newAlias);
  const legacy={fetch:()=>assert.fail('Denied request must never reach legacy worker')};
  const req=new Request(origin+'/api/agent-os',{headers:{cookie:'fixture=not-an-actual-session'}});
  const denied=await ownerGateway(req,legacyEnv,ctx(newAlias),legacy,()=>assert.fail('Not an existing legacy owner'),isOwnerEmail);
  assert.equal(denied.status,403);
  const existingAlias=aliases.find(email=>email!==primary&&isOwnerEmail(legacyEnv,email));
  assert.ok(existingAlias);
  const wrongAccount=await ownerGateway(req,legacyEnv,ctx(existingAlias),legacy,async()=>({role:'owner',email:primary}),isOwnerEmail);
  assert.equal(wrongAccount.status,403);
});
