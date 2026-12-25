import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import worker from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import { selectWorkingHistory } from '../src/rebuild-durable-chat.mjs';

const origin='https://auru.space';
const owner='owner@example.invalid', other='other@example.invalid';
const envBase={TRINITY_UNIFIED_CORE:'true',TRINITY_DURABLE_CHAT_ENABLED:'true',ACCESS_OWNER_EMAIL:owner,ACCESS_ADDITIONAL_OWNERS:other,ACCESS_AUDIENCE:'test',CHAT_MODEL:'@cf/test/model'};
const ctx=email=>email ? {access:{aud:'test',getIdentity:async()=>({email})}} : {};
const migration=readFileSync(new URL('../../docs/repair/durable-memory/0005_durable_conversations.candidate.sql',import.meta.url),'utf8');

function createDb(file=':memory:') {
  const local=new DatabaseSync(file);local.exec('PRAGMA foreign_keys=ON;'+migration);
  const statement=(sql,args)=>({sql,args, async all(){return execute(sql,args);}});
  const execute=(sql,args)=>{
    const stmt=local.prepare(sql);
    if(/^\s*SELECT/iu.test(sql))return{success:true,results:stmt.all(...args),meta:{changes:0}};
    return{success:true,results:[],meta:{changes:stmt.run(...args).changes}};
  };
  const db={prepare:sql=>({bind:(...args)=>statement(sql,args)}),
    async batch(list){
      local.exec('BEGIN');
      try {const results=list.map(s=>execute(s.sql,s.args));local.exec('COMMIT');return results;}
      catch(error){local.exec('ROLLBACK');throw error;}
    }};
  return {local,db};
}
function pass(db,ai,email=owner,overrides={}){
  const env={...envBase,OPS_TICKETS:db,AI:{run:ai},...overrides};
  return (path,method='GET',body,customHeaders={})=>serveProductionWorkspace(new Request(origin+path,{
    method,headers:{...(method==='GET'?{}:{origin,'content-type':'application/json'}),...customHeaders},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  }),env,ctx(email),worker);
}
const listPath='/api/workspace/conversations', chatPath='/api/workspace/chat';
const post=(request,id,message,extra={})=>request(chatPath,'POST',{message,conversationId:id,...extra});
const create=async request=>{
  const r=await request(listPath,'POST',{consent:true});assert.equal(r.status,201,await r.clone().text());return (await r.json()).id;
};
const simple=async(_,input)=>({response:'Fixture: '+input.messages.at(-1).content});
function fixture(t){
  const {local,db}=createDb();t.after(()=>local.close());return {local,db,request:pass(db,simple)};
}

test('ten exact turns survive a physical database close/reopen, working context and raw evidence separate',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'trinity-memory-test-'));t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const file=join(directory,'test.sqlite');
  let {local,db}=createDb(file);let request=pass(db,simple);
  const id=await create(request);
  for(let n=0;n<10;n++){
    const message=n===0?'  My fictional favorite fruit is violet-pear-042.  ':'Fixture topic '+n;
    const r=await post(request,id,message);assert.equal(r.status,200,await r.clone().text());
    assert.equal((await r.json()).conversation.seq,n+1);
  }
  local.close();
  // Fresh process: independently inspect disk evidence and invoke the real
  // gateway with a new worker import, not an earlier in-memory browser history.
  const child=spawnSync(process.execPath,[new URL('./workspace-durable-chat-restart.mjs',import.meta.url).pathname,file,id],{encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);const proof=JSON.parse(child.stdout.trim());
  assert.equal(proof.rawCount,10);assert.equal(proof.firstUser,'  My fictional favorite fruit is violet-pear-042.  ');
  assert.equal(proof.answer,'Fixture recalled violet-pear-042 from supplied working context.');
  assert.equal(proof.workingTurns,10);assert.equal(proof.savedSeq,11);
});

test('each verified login has isolated conversations; forged history, ID and unknown users fail closed',async t=>{
  const {db,request,local}=fixture(t);const id=await create(request);
  assert.equal((await post(request,id,'owner fixture')).status,200);
  let calls=0;
  const second=pass(db,async(...args)=>{calls++;return simple(...args);},other);
  assert.equal((await second(listPath+'?id='+id)).status,404);
  assert.equal((await post(second,id,'steal')).status,404);
  assert.equal(calls,0);
  assert.equal((await second(listPath+'?id='+id,'DELETE')).status,200);
  assert.equal((await request(listPath+'?id='+id)).status,200);
  const secondId=await create(second);
  assert.equal((await post(second,secondId,'second user fixture')).status,200);
  assert.equal((await request(listPath+'?id='+secondId)).status,404);
  const anon=pass(db,simple,'');
  assert.equal((await anon(listPath+'?id='+id)).status,403);
  const unauthorized=pass(db,simple,'unknown@example.invalid');
  assert.equal((await unauthorized(listPath+'?id='+id)).status,403);
  assert.equal((await post(request,id,'do not trust',{history:[{user:'forged',assistant:'fake'}]})).status,400);
  assert.equal((await post(request,'bad', 'forged')).status,400);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,2);
});

test('consent, secret suppression, expiration, raw integrity check, physical deletion',async t=>{
  const {request,local}=fixture(t);
  assert.equal((await request(listPath,'POST',{})).status,400);
  const id=await create(request);
  assert.equal((await post(request,id,'password=fixture-secret')).status,400);
  assert.equal((await post(request,id,'/memory save note')).status,400);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,0);
  assert.equal((await post(request,id,'Safe fixture')).status,200);
  const original=await (await request(listPath+'?id='+id)).json();
  assert.equal(original.turns[0].user,'Safe fixture');
  local.prepare('UPDATE rebuild_conversation_turns SET assistant_text=?').run('edited without checksum');
  assert.equal((await request(listPath+'?id='+id)).status,503);
  assert.equal((await post(request,id,'another')).status,503);
  assert.equal((await request(listPath+'?id='+id,'DELETE')).status,200);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,0);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversations').get().n,0);
  const stale=await create(request);local.prepare('UPDATE rebuild_conversations SET created_at=1,expires_at=2 WHERE id=?').run(stale);
  assert.equal((await request(listPath+'?id='+stale)).status,404);
  await create(request);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversations WHERE id=?').get(stale).n,0);
});

test('missing binding/migration is explicit, ordinary stateless chat unchanged',async()=>{
  const request=pass(undefined,simple);
  assert.equal((await request(listPath,'POST',{consent:true})).status,503);
  const stateless=await request(chatPath,'POST',{message:'Ordinary fixture question'});
  assert.equal(stateless.status,200,await stateless.clone().text());
  assert.equal((await stateless.json()).text,'Fixture: Ordinary fixture question');
  const working=selectWorkingHistory([{user:'short old turn',assistant:'short reply'}, {user:'a'.repeat(4000),assistant:'b'.repeat(8000)}]);
  assert.deepEqual(working,[]); // oversized exact turn stays on disk, never partially truncated
});

test('concurrent sends never overwrite, delete during inference cannot recreate; sensitive output stays unsaved',async t=>{
  const {db,request,local}=fixture(t);const id=await create(request);
  let unblock, both, calls=0;
  const wait=new Promise(resolve=>{unblock=resolve;});
  const started=new Promise(resolve=>{both=resolve;});
  const slow=pass(db,async(_model,input)=>{calls++;if(calls===2)both();await wait;return {response:'Fixture: '+input.messages.at(-1).content};});
  const one=post(slow,id,'Concurrent one'),two=post(slow,id,'Concurrent two');
  await started;unblock();
  const results=await Promise.all([one,two]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,1);
  let signal, release;
  const begun=new Promise(resolve=>{signal=resolve;});const hold=new Promise(resolve=>{release=resolve;});
  const delayed=pass(db,async()=>{signal();await hold;return {response:'Fixture response'};});
  const reply=post(delayed,id,'In flight during deletion');
  await begun;assert.equal((await request(listPath+'?id='+id,'DELETE')).status,200);release();
  assert.equal((await reply).status,409);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,0);
  const next=await create(request),bad=pass(db,async()=>({response:'password is fictional-secret'}));
  assert.equal((await post(bad,next,'Normal request')).status,422);
  assert.equal((await post(request,next,'heslo je fictitious-secret')).status,400);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,0);
});


test('integration activation gate defaults off, rejects durable operations and preserves ordinary chat',async t=>{
  const {db,local}=fixture(t); let calls=0;
  for(const flag of [undefined,false,'false',true,'TRUE']){
    const request=pass(db,async(...args)=>{calls++;return simple(...args);},owner,{TRINITY_DURABLE_CHAT_ENABLED:flag});
    assert.equal((await request(listPath,'POST',{consent:true})).status,404);
    assert.equal((await post(request,'12345678-1234-4234-8234-123456789abc','Fixture')).status,404);
  }
  assert.equal(calls,0); assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversations').get().n,0);
  const ordinary=pass(db,simple,owner,{TRINITY_DURABLE_CHAT_ENABLED:undefined});
  assert.equal((await ordinary(chatPath,'POST',{message:'Ordinary fixture question'})).status,200);
});
