import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createTenantProfileService} from '../src/tenant-profile.js';
const ddl=readFileSync(new URL('../../docs/tenant-profile/staging-candidate.sql',import.meta.url),'utf8');
const now=Date.parse('2026-12-25T00:00:00Z');
const issuer='https://accounts.google.com',audience='fixture-client';
const key=new Uint8Array(32).fill(17); // synthetic, never production
const claims=(subject='person-a',more={})=>({verified:true,method:'OIDC_VERIFIED_SESSION',active:true,issuer,audience,subject,expires_at_ms:now+60000,...more});
const errors=(status,reason)=>error=>error.status===status&&error.reason===reason;
function fixture(){
  const raw=new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys=ON;');raw.exec(ddl);
  // Real SQLite transactions and constraints behind a minimal D1 API fixture.
  const prep=sql=>({bind(...args){const stmt=raw.prepare(sql);return {first:async()=>stmt.get(...args)??null,run:async()=>stmt.run(...args),sync:()=>stmt.run(...args)};}});
  const db={prepare:prep,batch:async stmts=>{raw.exec('BEGIN IMMEDIATE');try{const result=stmts.map(stmt=>stmt.sync());raw.exec('COMMIT');return result;}catch(e){raw.exec('ROLLBACK');throw e;}}};
  const verified=new WeakMap();
  const request=(claim)=>{const r=new Request('https://auru.space/api/auth/profile/v2',{headers:{'X-User-Role':'owner','X-Tenant-ID':'fake'}});verified.set(r,claim);return r;};
  const service=(overrides={})=>createTenantProfileService({db,verifyRequest:async r=>verified.get(r),
    expectedIssuers:new Map([[issuer,audience],['https://other.example.test','fixture-client']]),
    identityKey:key,enabled:true,allowProvision:true,clock:()=>now,...overrides});
  return {raw,db,request,service,close:()=>raw.close()};
}
async function withFixture(fn){const f=fixture();try{await fn(f);}finally{f.close();}}
test('schema idempotent and foreign key enforces tenant + user composite',()=>withFixture(async f=>{
  f.raw.exec(ddl);assert.throws(()=>f.raw.prepare("INSERT INTO tenant_profile_identities_v1 VALUES ('https://i','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','missing','missing','active','now')").run(),/FOREIGN KEY/);
}));
test('disabled by default; no database read required',async()=>{
  const s=createTenantProfileService();
  await assert.rejects(s.getOwn(new Request('https://example.test')),errors(503,'PROFILE_V1_DISABLED'));
});
test('enabled missing verified adapter/key/issuer config fails closed',()=>{
  assert.throws(()=>createTenantProfileService({enabled:true}),errors(503,'PROFILE_V1_MISCONFIGURED'));
});
test('unverified or legacy email-only session forbidden even if role owner',()=>withFixture(async f=>{
  const s=f.service();const r=f.request({email:'owner@example.test',role:'owner',verified:false});
  await assert.rejects(s.getOwn(r),errors(401,'VERIFIED_IDENTITY_REQUIRED'));
  await assert.rejects(s.provisionOwn(r),errors(401,'VERIFIED_IDENTITY_REQUIRED'));
}));
test('raw forged headers, unverified claim or expired issuer/audience fail',()=>withFixture(async f=>{
  const s=f.service();const invalid=[undefined,claims('a',{active:false}),claims('a',{method:'LEGACY_EMAIL_SESSION'}),claims('a',{expires_at_ms:now}),claims('a',{issuer:'https://evil.example'}),claims('a',{audience:'other'}),claims('a',{subject:''}),claims('a',{subject:' a '}),claims('a',{subject:'a\n'})];
  for(const c of invalid)await assert.rejects(s.getOwn(f.request(c)),errors(401,'VERIFIED_IDENTITY_REQUIRED'));
}));
test('GET has no provisioning side effect; provisioning opt-in only',()=>withFixture(async f=>{
  const r=f.request(claims());const s=f.service({allowProvision:false});
  await assert.rejects(s.getOwn(r),errors(404,'PROFILE_NOT_FOUND'));
  await assert.rejects(s.provisionOwn(r),errors(403,'PROFILE_PROVISION_DISABLED'));
  assert.equal(f.raw.prepare('SELECT count(*) n FROM tenant_profiles_v1').get().n,0);
}));
test('new provision is always unprivileged user regardless of email/owner claims',()=>withFixture(async f=>{
  const r=f.request(claims('person-a',{email:'owner@example.test',role:'owner',tenant_id:'chosen',user_id:'chosen'}));
  const result=await f.service().provisionOwn(r);
  assert.equal(result.role,'user');assert.equal(result.locale,'en');assert.notEqual(result.user_id,'chosen');assert.notEqual(result.tenant_id,'chosen');
  assert.equal('subject' in result,false);assert.equal('email' in result,false);assert.equal('subject_key' in result,false);
}));
test('same canonical Google issuer/sub persists across email changes and sessions',()=>withFixture(async f=>{
  const s=f.service();const a=await s.provisionOwn(f.request(claims('person-a',{email:'first@example.test'})));
  const b=await s.getOwn(f.request(claims('person-a',{issuer:'accounts.google.com',email:'changed@example.test'})));
  assert.deepEqual(a,b);assert.equal(f.raw.prepare('SELECT count(*) n FROM tenant_profiles_v1').get().n,1);
}));
test('same email does not merge different subjects or issuers, including owner alias',()=>withFixture(async f=>{
  const s=f.service();const a=await s.provisionOwn(f.request(claims('person-a',{email:'owner@example.test'})));
  const b=await s.provisionOwn(f.request(claims('person-b',{email:'owner@example.test'})));
  const c=await s.provisionOwn(f.request(claims('person-a',{issuer:'https://other.example.test',email:'owner@example.test'})));
  assert.equal(new Set([a.tenant_id,b.tenant_id,c.tenant_id]).size,3);
  assert.equal(new Set([a.user_id,b.user_id,c.user_id]).size,3);
  assert.equal(b.role,'user');assert.equal(c.role,'user');
}));
test('stored identity keys are HMACs rather than raw provider subjects',()=>withFixture(async f=>{
  await f.service().provisionOwn(f.request(claims('person-a')));
  const id=f.raw.prepare('SELECT subject_key FROM tenant_profile_identities_v1').get().subject_key;
  assert.match(id,/^[a-f0-9]{64}$/);assert.notEqual(id,'person-a');
}));
test('concurrent first sign-in one identity and no orphan profile',()=>withFixture(async f=>{
  const s=f.service();const [a,b]=await Promise.all([s.provisionOwn(f.request(claims())),s.provisionOwn(f.request(claims()))]);
  assert.deepEqual(a,b);assert.equal(f.raw.prepare('SELECT count(*) n FROM tenant_profiles_v1').get().n,1);
  assert.equal(f.raw.prepare('SELECT count(*) n FROM tenant_profile_identities_v1').get().n,1);
}));
test('profile update only self, tenant predicate prevents same display/name crossover',()=>withFixture(async f=>{
  const s=f.service();const a=f.request(claims('a')),b=f.request(claims('b'));
  await s.provisionOwn(a);const oldB=await s.provisionOwn(b);
  const updated=await s.updateOwn(a,{display_name:'Basterix test',locale:'sk',expected_version:0});
  assert.equal(updated.display_name,'Basterix test');assert.equal(updated.locale,'sk');assert.equal(updated.version,1);
  assert.deepEqual(await s.getOwn(b),oldB);
}));
test('client cannot set role, owner, tenant, user ID, email, or arbitrary fields',()=>withFixture(async f=>{
  const s=f.service();const req=f.request(claims());await s.provisionOwn(req);
  for(const field of ['role','owner','tenant_id','user_id','email','subject','permissions','__proto__']){
    const bad=JSON.parse(JSON.stringify({expected_version:0,display_name:'new',[field]:'owner'}));
    await assert.rejects(s.updateOwn(req,bad),errors(400,'INVALID_PROFILE_PATCH'));
  }
  assert.equal((await s.getOwn(req)).role,'user');
}));
test('optimistic concurrency rejects stale patch; validation rejects oversized/invalid/empty',()=>withFixture(async f=>{
  const s=f.service(),r=f.request(claims());await s.provisionOwn(r);
  await s.updateOwn(r,{display_name:'first',expected_version:0});
  await assert.rejects(s.updateOwn(r,{display_name:'second',expected_version:0}),errors(409,'PROFILE_CHANGED_OR_REVOKED'));
  await assert.rejects(s.updateOwn(r,{display_name:'x'.repeat(61),expected_version:1}),errors(400,'INVALID_DISPLAY_NAME'));
  await assert.rejects(s.updateOwn(r,{locale:'fr',expected_version:1}),errors(400,'INVALID_LOCALE'));
  await assert.rejects(s.updateOwn(r,{expected_version:1}),errors(400,'INVALID_PROFILE_PATCH'));
  assert.equal((await s.getOwn(r)).display_name,'first');
}));
test('revoked identity cannot read/write/re-provision; blocked profile denied',()=>withFixture(async f=>{
  const s=f.service();const a=f.request(claims('a'));const b=f.request(claims('b'));const x=await s.provisionOwn(a);const y=await s.provisionOwn(b);
  f.raw.prepare("UPDATE tenant_profile_identities_v1 SET status='revoked' WHERE tenant_id=? AND user_id=?").run(x.tenant_id,x.user_id);
  await assert.rejects(s.getOwn(a),errors(404,'PROFILE_NOT_FOUND'));
  await assert.rejects(s.updateOwn(a,{display_name:'bad',expected_version:0}),errors(404,'PROFILE_NOT_FOUND'));
  await assert.rejects(s.provisionOwn(a),errors(503,'PROFILE_STORE_UNAVAILABLE'));
  f.raw.prepare("UPDATE tenant_profiles_v1 SET status='blocked' WHERE tenant_id=? AND user_id=?").run(y.tenant_id,y.user_id);
  await assert.rejects(s.getOwn(b),errors(403,'PROFILE_NOT_ACTIVE'));
  await assert.rejects(s.provisionOwn(b),errors(403,'PROFILE_NOT_ACTIVE'));
}));
test('synthetic operator-approved owner mapping preserved but never auto-promoted',()=>withFixture(async f=>{
  const s=f.service();const r=f.request(claims('approved-owner'));const a=await s.provisionOwn(r);
  // Simulate separately authorized DB provisioning; not a public module action.
  f.raw.prepare("UPDATE tenant_profiles_v1 SET role='owner' WHERE tenant_id=? AND user_id=?").run(a.tenant_id,a.user_id);
  const owner=await s.getOwn(r);assert.equal(owner.role,'owner');
  const unrelated=await s.provisionOwn(f.request(claims('unverified-alias',{email:'same-owner@example.test',role:'owner'})));
  assert.equal(unrelated.role,'user');assert.notEqual(unrelated.tenant_id,owner.tenant_id);
}));
test('database unavailable yields 503 not success or legacy fallback',()=>withFixture(async f=>{
  const r=f.request(claims()),s=f.service({db:{prepare(){throw Error('offline')},batch(){throw Error('offline')}}});
  await assert.rejects(s.getOwn(r),errors(503,'PROFILE_STORE_UNAVAILABLE'));
}));
