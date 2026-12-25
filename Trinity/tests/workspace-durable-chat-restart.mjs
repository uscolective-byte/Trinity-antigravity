import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
const [file,id]=process.argv.slice(2), dbFile=new DatabaseSync(file);
dbFile.exec('PRAGMA foreign_keys=ON');
const rows=dbFile.prepare('SELECT seq,user_text FROM rebuild_conversation_turns WHERE conversation_id=? ORDER BY seq').all(id);
const execute=(sql,args)=>{
  const stmt=dbFile.prepare(sql);
  if(/^\s*SELECT/iu.test(sql))return{success:true,results:stmt.all(...args),meta:{changes:0}};
  return{success:true,results:[],meta:{changes:stmt.run(...args).changes}};
};
const db={prepare:sql=>({bind:(...args)=>({sql,args,async all(){return execute(sql,args);}})}),
 async batch(items){dbFile.exec('BEGIN');try{const result=items.map(x=>execute(x.sql,x.args));dbFile.exec('COMMIT');return result;}catch(e){dbFile.exec('ROLLBACK');throw e;}}};
const owner='owner@example.invalid';
const env={TRINITY_UNIFIED_CORE:'true',TRINITY_DURABLE_CHAT_ENABLED:'true',ACCESS_OWNER_EMAIL:owner,ACCESS_ADDITIONAL_OWNERS:'other@example.invalid',ACCESS_AUDIENCE:'test',CHAT_MODEL:'@cf/test/model',OPS_TICKETS:db,
 AI:{run:async(_,params)=>{
   const prior=params.messages.slice(1,-1);assert.equal(prior.length,20);
   assert.equal(prior[0].content,'  My fictional favorite fruit is violet-pear-042.  ');
   return{response:'Fixture recalled violet-pear-042 from supplied working context.'};
 }}};
const r=await serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{
 method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},
 body:JSON.stringify({message:'What is my fictional favorite fruit?',conversationId:id})
}),env,{access:{aud:'test',getIdentity:async()=>({email:owner})}},worker);
assert.equal(r.status,200,await r.clone().text());
const j=await r.json();
console.log(JSON.stringify({rawCount:rows.length,firstUser:rows[0].user_text,answer:j.text,workingTurns:j.conversation.workingTurns,savedSeq:j.conversation.seq}));
dbFile.close();
