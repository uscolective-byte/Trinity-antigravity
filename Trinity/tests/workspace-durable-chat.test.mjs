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

const searchPath=listPath+'/search', erasePath=listPath+'/erase';
const search=(r,input)=>r(searchPath,'POST',input);
const erase=(r,body={confirm:'ERASE_SAVED_TEXT_MEMORY'})=>r(erasePath,'POST',body);

test('literal read-only recall across own conversations, paginated exact sources, no model and no cross-login',async t=>{
  const {db,request,local}=fixture(t), first=await create(request), second=await create(request);
  await post(request,first,'literal %_ token fixture');
  await post(request,first,'ordinary phrase');
  await post(request,second,'literal %_ duplicate fixture');
  const secondLogin=pass(db,simple,other), otherId=await create(secondLogin);
  await post(secondLogin,otherId,'literal %_ private second login');
  let calls=0;
  const reader=pass(db,async()=>{calls++;throw Error('recall must not infer');});
  const one=await (await search(reader,{query:'%_',limit:1})).json();
  assert.equal(one.status,'verified-recall');assert.equal(one.results.length,1);assert.ok(one.nextCursor);
  const two=await (await search(reader,{query:'%_',limit:1,cursor:one.nextCursor})).json();
  assert.equal(two.results.length,1);assert.equal(two.nextCursor,null);
  const found=[...one.results,...two.results];
  assert.deepEqual(new Set(found.map(r=>r.conversationId)),new Set([first,second]));
  for(const record of found){
    const row=local.prepare('SELECT digest,user_text,assistant_text FROM rebuild_conversation_turns WHERE conversation_id=? AND seq=?').get(record.conversationId,record.seq);
    assert.deepEqual([record.digest,record.user,record.assistant],[row.digest,row.user_text,row.assistant_text]);
  }
  assert.equal(calls,0);
  assert.deepEqual((await (await search(reader,{query:"%' OR 1=1 --"})).json()).results,[]);
  assert.deepEqual((await (await search(reader,{query:'literal',conversationId:otherId})).json()).results,[]);
  assert.equal((await search(reader,{query:'literal',user_id:other})).status,400);
  assert.equal((await search(reader,{query:'literal',cursor:{conversationId:first,seq:-1}})).status,400);
  assert.equal((await search(reader,{query:'password=fictional-private'})).status,400);
  assert.equal((await reader(searchPath,'POST',{query:'literal'},{origin:'https://other.invalid'})).status,403);
  assert.equal((await pass(db,simple,'')(searchPath,'POST',{query:'literal'})).status,403);
  local.prepare('UPDATE rebuild_conversation_turns SET assistant_text=? WHERE conversation_id=? AND seq=1').run('tampered matching row',first);
  assert.equal((await search(reader,{query:'literal',conversationId:first})).status,503);
});

test('pinned full archive pagination remains gap-free despite append; working provenance matches raw source',async t=>{
  const {request}=fixture(t);const id=await create(request);
  for(let n=1;n<=4;n++)assert.equal((await post(request,id,'Fixture '+n)).status,200);
  const start=await (await request(listPath+'?id='+id+'&limit=2')).json();
  assert.equal(start.status,'verified-history-page');assert.deepEqual(start.turns.map(t=>t.seq),[1,2]);
  assert.equal(start.through,4);assert.equal(start.nextAfter,2);
  const next=await (await post(request,id,'new append')).json();
  assert.deepEqual(next.conversation.workingSourceTurns.map(t=>t.seq),[1,2,3,4]);
  const final=await (await request(listPath+'?id='+id+'&limit=2&after=2&through=4')).json();
  assert.deepEqual(final.turns.map(t=>t.seq),[3,4]);assert.equal(final.nextAfter,null);
  const source=[...start.turns,...final.turns].map(({seq,digest,recordedAt})=>({seq,digest,recordedAt}));
  assert.deepEqual(next.conversation.workingSourceTurns,source);
  assert.equal((await request(listPath+'?id='+id+'&limit=1&through=199')).status,400);
  assert.equal((await request(listPath+'?id='+id+'&after=0&after=1')).status,400);
  assert.equal((await request(listPath+'?id='+id+'&limit=0')).status,400);
  const all=await (await request(listPath+'?id='+id)).json();
  assert.equal(all.turns.length,5);
});

test('explicit scoped erase verifies every saved transcript gone, keeps other records, receipt not linked to account',async t=>{
  const {db,request,local}=fixture(t), first=await create(request), second=await create(request);
  await post(request,first,'owner saved');
  await post(request,second,'owner saved second');
  const otherRequest=pass(db,simple,other), outsider=await create(otherRequest);
  await post(otherRequest,outsider,'other saved');
  assert.equal((await erase(request,{})).status,400);
  assert.equal((await erase(request,{confirm:'ERASE_SAVED_TEXT_MEMORY',user_id:other})).status,400);
  assert.equal((await request(erasePath,'POST',{confirm:'ERASE_SAVED_TEXT_MEMORY'},{origin:'https://other.invalid'})).status,403);
  assert.equal((await pass(db,simple,'')(erasePath,'POST',{confirm:'ERASE_SAVED_TEXT_MEMORY'})).status,403);
  const response=await erase(request);assert.equal(response.status,200,await response.clone().text());
  const j=await response.json();assert.equal(j.status,'verified-saved-text-erasure');
  assert.equal(j.remainingCoverage,'not-account-wide-erasure');assert.ok(j.notErased.includes('provider-logs-and-backups'));
  assert.deepEqual(Object.keys(j.receipt).sort(),['category','id','recordedAt']);
  const receipt=local.prepare('SELECT * FROM rebuild_durable_erasure_receipts WHERE id=?').get(j.receipt.id);
  assert.deepEqual({...receipt},{id:j.receipt.id,recorded_at:j.receipt.recordedAt,category:'durable-text'});
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversations').get().n,1);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,1);
  assert.equal((await request(listPath+'?id='+first)).status,404);
  assert.equal((await request(listPath+'?id='+second)).status,404);
  assert.deepEqual((await (await search(request,{query:'owner saved'})).json()).results,[]);
  assert.equal((await otherRequest(listPath+'?id='+outsider)).status,200);
  // A missing candidate receipt table prevents a false success or partial purge.
  const newer=await create(request);await post(request,newer,'must survive failed atomically');
  local.exec('DROP TABLE rebuild_durable_erasure_receipts');
  assert.equal((await erase(request)).status,503);
  assert.equal((await request(listPath+'?id='+newer)).status,200);
});

test('erase during inference rejects stale write; flag off blocks recall/erase before queries',async t=>{
  const {db,request,local}=fixture(t);const id=await create(request);
  let entered,release;const started=new Promise(resolve=>{entered=resolve;}),hold=new Promise(resolve=>{release=resolve;});
  const delayed=pass(db,async()=>{entered();await hold;return {response:'No resurrection fixture'};});
  const job=post(delayed,id,'in-flight');
  await started;assert.equal((await erase(request)).status,200);release();assert.equal((await job).status,409);
  assert.equal(local.prepare('SELECT COUNT(*) AS n FROM rebuild_conversation_turns').get().n,0);
  const disabled=pass({prepare:()=>assert.fail('read while disabled'),batch:()=>assert.fail('write while disabled')},simple,owner,{TRINITY_DURABLE_CHAT_ENABLED:'false'});
  assert.equal((await search(disabled,{query:'hello'})).status,404);assert.equal((await erase(disabled)).status,404);
});
