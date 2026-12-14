import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {googleLoginAvailable,googleAuthRequired,googleOwnerRecoveryEmail,googleOwnerRecoveryEmails,recoverActiveGoogleOwner,beginGoogleLogin} from '../src/google-auth.js';
const email='owner@example.invalid';
const sub='100000000000000000001';
const env={GOOGLE_OWNER_RECOVERY_EMAIL:email,TRINITY_OWNER_EMAILS:email,GOOGLE_ENABLED:'false'};
test('Owner recovery only applies on the exact production origin and keeps password login optional',()=>{
  assert.equal(googleLoginAvailable(env,new Request('https://auru.space/api/auth/config')),true);
  assert.equal(googleLoginAvailable(env,new Request('https://auru.dev/api/auth/config')),false);
  assert.equal(googleLoginAvailable({...env,TRINITY_OWNER_EMAILS:''},new Request('https://auru.space/')),false);
  assert.equal(googleAuthRequired(env),false);
  assert.equal(googleOwnerRecoveryEmail(env,new Request('https://public.auru.space/')), '');
});
test('Existing active owner links a verified Google subject once without modifying password or role',async()=>{
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec("CREATE TABLE ops_users(email TEXT PRIMARY KEY,role TEXT,status TEXT,google_sub TEXT UNIQUE,password_hash TEXT,updated_at TEXT);");
  sqlite.prepare('INSERT INTO ops_users VALUES(?,?,?,?,?,?)').run(email,'admin','active','legacy-owner','unchanged',null);
  const DB={prepare(sql){return {bind(...args){return {async first(){return sqlite.prepare(sql).get(...args);},async run(){return {meta:sqlite.prepare(sql).run(...args)};}};}};}};
  const e={...env,DB};
  assert.equal(await recoverActiveGoogleOwner(e,email,{email,sub}),true);
  assert.equal(await recoverActiveGoogleOwner(e,email,{email,sub}),true);
  assert.equal(await recoverActiveGoogleOwner(e,email,{email,sub:'100000000000000000002'}),false);
  assert.equal(await recoverActiveGoogleOwner(e,email,{email:'other@example.invalid',sub}),false);
  const row=sqlite.prepare('SELECT role,status,password_hash,google_sub FROM ops_users').get();
  assert.deepEqual({...row},{role:'admin',status:'active',password_hash:'unchanged',google_sub:sub});
  sqlite.prepare("UPDATE ops_users SET status='blocked' WHERE email=?").run(email);
  assert.equal(await recoverActiveGoogleOwner(e,email,{email,sub}),false);
  sqlite.close();
});
test('Recovery begins a PKCE flow with the configured canonical callback and exact owner hint',async()=>{
  let operations=0;
  const cfg={...env,GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'fixture',GOOGLE_ADMIN_EMAILS:email,
    TRINITY_ADMIN_EMAILS:email,GOOGLE_REDIRECT_URI:'https://auru.space/auth/google/callback',
    DB:{prepare(){return {bind(){return {async run(){operations++;}};}};}}};
  const r=await beginGoogleLogin(cfg,new Request('https://auru.space/api/auth/google/start'));
  const u=new URL(r.headers.get('Location'));
  assert.equal(operations,2);
  assert.equal(r.status,303);
  assert.equal(u.origin,'https://accounts.google.com');
  assert.equal(u.searchParams.get('redirect_uri'),'https://auru.space/auth/google/callback');
  assert.equal(u.searchParams.get('login_hint'),email);
  assert.equal(u.searchParams.get('code_challenge_method'),'S256');
  assert.match(r.headers.get('Set-Cookie'),/HttpOnly; Secure; SameSite=Lax/);
});

test('Production recovery lists both approved owners, excludes unlisted owners and leaves Google account choice open',async()=>{
  const second='second@example.invalid', unapproved='unapproved@example.invalid';
  const cfg={...env,GOOGLE_OWNER_RECOVERY_EMAIL:`${email}, SECOND@example.invalid, ${email}, outsider@example.invalid`,
    TRINITY_OWNER_EMAILS:`${email},${second},${unapproved}`,GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'fixture',
    TRINITY_ADMIN_EMAILS:email,GOOGLE_REDIRECT_URI:'https://auru.space/auth/google/callback',
    DB:{prepare(){return {bind(){return {async run(){}};}};}}};
  const request=new Request('https://auru.space/auth/google/start');
  assert.deepEqual(googleOwnerRecoveryEmails(cfg,request),[email,second]);
  assert.deepEqual(googleOwnerRecoveryEmails(cfg,new Request('https://auru.dev/auth/google/start')),[]);
  const r=await beginGoogleLogin(cfg,request);
  const target=new URL(r.headers.get('Location'));
  assert.equal(target.searchParams.get('login_hint'),null);
  assert.equal(target.searchParams.get('prompt'),'select_account');
  assert.equal(target.searchParams.get('redirect_uri'),'https://auru.space/auth/google/callback');
});
