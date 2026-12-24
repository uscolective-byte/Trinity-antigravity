import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import worker from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
const schema=await readFile(new URL('../migrations-rebuild-ops/0004_account_profiles.sql',import.meta.url),'utf8');
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec(schema);
 const db={prepare(s){const stmt=sql.prepare(s);return{bind(...v){return{first:async()=>stmt.get(...v),execute:()=>({success:true,results:stmt.columns().length?stmt.all(...v):(stmt.run(...v),[])})}}}},async batch(stmts){sql.exec('BEGIN');try{const out=stmts.map(s=>s.execute());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const owner='owner@example.invalid',other='other@example.invalid';
 const access=email=>({access:{aud:'test-audience',getIdentity:async()=>({email})}});
 const env={TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:owner,ACCESS_ADDITIONAL_OWNERS:other,ACCESS_AUDIENCE:'test-audience',OPS_TICKETS:db};
 const send=(path,who=owner,options={},overrides={})=>serveProductionWorkspace(new Request('https://auru.space'+path,options),{...env,...overrides},access(who),worker);
 const form=body=>({method:'POST',headers:{origin:'https://auru.space','content-type':'application/x-www-form-urlencoded'},body});
 const challenge=async(who=owner)=>{
  const response=await send('/account/profile',who);
  const nonce=(await response.text()).match(/name="csrf" value="([a-f0-9]{64})"/)[1];
  const cookie=response.headers.get('set-cookie').split(';')[0];
  return {nonce,cookie,attributes:response.headers.get('set-cookie'),referrer:response.headers.get('referrer-policy')};
 };
 const post=async(body,who=owner)=>{
  const {nonce,cookie}=await challenge(who);
  const options=form(body+'&csrf='+nonce);options.headers.cookie=cookie;
  return send('/account/profile',who,options);
 };
 const chat=(who)=>send('/api/workspace/chat',who,{method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},body:JSON.stringify({message:'/profile'})});
 return{owner,other,send,form,post,challenge,chat,sql,close:()=>sql.close()};
}
test('real unified portal path persists isolated per-account preferences and honors deletion',async()=>{
 const f=fixture();try{
 assert.equal((await f.post('operation=save&nickname=Alpha&focus=research')).status,303);
 assert.equal((await f.post('operation=save&nickname=Beta&focus=business',f.other)).status,303);
 const a=await(await f.send('/account/profile')).text(),b=await(await f.send('/account/profile',f.other)).text();
 assert.match(a,/value="Alpha"/);assert.doesNotMatch(a,/value="Beta"/);assert.match(b,/value="Beta"/);assert.doesNotMatch(b,/value="Alpha"/);
 assert.doesNotMatch(JSON.stringify(f.sql.prepare('SELECT * FROM rebuild_account_profiles').all()),/example\.invalid/);
 assert.match((await(await f.chat()).json()).text,/Alpha/);
 assert.match((await(await f.chat(f.other)).json()).text,/Beta/);
 assert.equal((await f.post('operation=delete',f.other)).status,303);
 assert.match(await(await f.send('/account/profile',f.other)).text(),/No saved profile/);
 assert.match(await(await f.send('/account/profile')).text(),/Alpha/);
 }finally{f.close();}
});
test('rejects spoofed account fields, anonymous and nonallowed users, cross-origin and invalid input',async()=>{
 const f=fixture();try{
 assert.equal((await f.send('/account/profile','stranger@example.invalid')).status,403);
 assert.equal((await f.send('/account/profile',null)).status,403);
 assert.equal((await f.post('operation=save&nickname=One&focus=all&email=owner%40example.invalid',f.other)).status,400);
 assert.equal((await f.post('operation=save&nickname=One&nickname=Two&focus=all')).status,400);
 assert.equal((await f.post('operation=save&nickname=One&focus=owner')).status,400);
 assert.equal((await f.post('operation=save&nickname=token%3Dsecret&focus=all')).status,400);
 assert.equal((await f.send('/account/profile',f.owner,{...f.form('operation=delete'),headers:{origin:'https://bad.invalid','content-type':'application/x-www-form-urlencoded'}})).status,403);
 assert.equal((await f.send('/account/profile?email=other')).status,404);
 assert.equal((await f.send('/account/profile',f.owner,{method:'PUT'})).status,405);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM rebuild_account_profiles').get().n,0);
 }finally{f.close();}
});
test('profile UI does not reuse device-shared local data; escapes nickname and fails closed on missing DB',async()=>{
 const f=fixture();try{
 const page=await(await f.send('/')).text();assert.match(page,/href="\/account\/profile"/);assert.doesNotMatch(page,/id="local-profile"/);
 assert.equal((await f.post('operation=save&nickname=%3Cimg%3E&focus=all')).status,303);
 const html=await(await f.send('/account/profile')).text();assert.match(html,/&lt;img&gt;/);assert.doesNotMatch(html,/<img>/);
 assert.equal((await f.send('/account/profile',f.owner,{}, {OPS_TICKETS:undefined})).status,503);
 assert.equal((await f.send('/account/profile')).headers.get('cache-control'),'no-store');
 }finally{f.close();}
});

test('native form CSRF: opaque Origin allowed only for bound same-origin navigation and fresh challenge',async()=>{
 const f=fixture();try{
 const form='operation=save&nickname=FormUser&focus=all';
 const challenge=await f.challenge();
 assert.match(challenge.attributes,/^__Host-trinity-profile-csrf=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=600$/);
 assert.equal(challenge.referrer,'same-origin');
 const native={'sec-fetch-site':'same-origin','sec-fetch-mode':'navigate','sec-fetch-dest':'document'};
 const submit=(who,origin,meta,cookie=challenge.cookie,nonce=challenge.nonce)=>f.send('/account/profile',who,{method:'POST',headers:{...(origin===undefined?{}:{origin}),...meta,cookie,'content-type':'application/x-www-form-urlencoded'},body:form+'&csrf='+nonce});
 assert.equal((await submit(f.owner,'https://evil.invalid',native)).status,403);
 assert.equal((await submit(f.owner,'null',{'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate','sec-fetch-dest':'document'})).status,403);
 assert.equal((await submit(f.owner,undefined,{})).status,403);
 assert.equal((await submit(f.owner,'null',native,'')).status,403);
 assert.equal((await submit(f.owner,'null',native,challenge.cookie,'0'.repeat(64))).status,403);
 assert.equal((await submit(f.owner,'https://auru.space',{},challenge.cookie+'; '+challenge.cookie)).status,403);
 assert.equal((await submit(f.other,'https://auru.space',{},challenge.cookie)).status,403);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM rebuild_account_profiles').get().n,0);
 const accepted=await submit(f.owner,'null',native);
 assert.equal(accepted.status,303);
 assert.match(accepted.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal(f.sql.prepare('SELECT nickname FROM rebuild_account_profiles').get().nickname,'FormUser');
 const c2=await f.challenge();
 assert.notEqual(c2.nonce,challenge.nonce);
 assert.equal((await submit(f.owner,undefined,native,c2.cookie,c2.nonce)).status,303);
 }finally{f.close();}
});
