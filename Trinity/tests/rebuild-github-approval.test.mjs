import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { prepareGitHubWrite, listGitHubWrites, executeGitHubWrite } from '../src/rebuild-github-approval.mjs';
import { handleGitHubWorkspace } from '../src/rebuild-github-ui.mjs';
const schema = await readFile(new URL('../migrations-rebuild-ops/0003_github_approvals.sql',import.meta.url),'utf8');

function database() {
  const local=new DatabaseSync(':memory:');
  local.exec(schema);
  return {close:()=>local.close(), prepare(sql){
    const statement=local.prepare(sql);
    return {bind(...values){
      return {first:async()=>statement.get(...values),all:async()=>({results:statement.all(...values)})};
    }};
  }};
}

test('one verified approval has one external attempt, exact hash and scope',async()=>{
  const db=database();
  try{
    const draft=await prepareGitHubWrite(db,'prod:one','theme',{kind:'theme',accent:'blue'});
    assert.equal(draft.state,'pending');
    assert.equal((await listGitHubWrites(db,'prod:two')).length,0);
    let writes=0;
    const run=async(kind,args,id)=>{
      writes++;assert.equal(kind,'theme');assert.equal(args.accent,'blue');assert.equal(id,draft.id);
      return {state:'verified',url:'https://github.com/uscolective-byte/Trinity-antigravity/pull/42'};
    };
    assert.deepEqual(await executeGitHubWrite(db,'prod:two',draft.id,draft.args_hash,run),{state:'not-pending'});
    assert.deepEqual(await executeGitHubWrite(db,'prod:one',draft.id,'a'.repeat(64),run),{state:'not-pending'});
    const results=await Promise.all([0,1].map(()=>executeGitHubWrite(db,'prod:one',draft.id,draft.args_hash,run)));
    assert.equal(writes,1);
    assert.deepEqual(results.map(x=>x.state).sort(),['not-pending','verified']);
    assert.equal((await listGitHubWrites(db,'prod:one'))[0].result_url,'https://github.com/uscolective-byte/Trinity-antigravity/pull/42');
  }finally{db.close();}
});

test('wrong repo receipts remain unconfirmed, sensitive input rejected, no retry',async()=>{
  const db=database();
  try{
    assert.deepEqual(await prepareGitHubWrite(db,'owner','issue',{title:'Secret',body:'token=example'}),{state:'invalid'});
    const draft=await prepareGitHubWrite(db,'owner','issue',{title:'Demo',body:'Nothing sent'});
    const res=await executeGitHubWrite(db,'owner',draft.id,draft.args_hash,async()=>({state:'verified',url:'https://github.com/elsewhere/elsewhere/issues/42'}));
    assert.deepEqual(res,{state:'unconfirmed',url:null});
    assert.deepEqual(await executeGitHubWrite(db,'owner',draft.id,draft.args_hash,()=>assert.fail('never retry')),{state:'not-pending'});
  }finally{db.close();}
});

test('workspace prepares without credentials and refuses cross-origin or disconnected execution',async()=>{
  const db=database();
  try{
    const base='https://auru.space';
    const url=new URL(base+'/github');
    const req=(body,origin=base)=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body});
    const env={REBUILD_MODE:'access-portal',OPS_TICKETS:db};
    assert.equal((await handleGitHubWorkspace(new Request(url),url,'',env,null)).status,403);
    const plan='intent=prepare&kind=theme&accent=orange';
    assert.equal((await handleGitHubWorkspace(req(plan,'https://outside.test'),url,'',env,'prod:one')).status,403);
    assert.equal((await handleGitHubWorkspace(req(plan),url,'',env,'prod:one')).status,303);
    const list=await listGitHubWrites(db,'prod:one');
    const draft=list[0];
    const page=await (await handleGitHubWorkspace(new Request(url),url,'',env,'prod:one')).text();
    assert.match(page,/oranžová/);assert.match(page,/Zápis nie je pripojený/);
    const send='intent=execute&approvalId='+draft.id+'&argsHash='+draft.args_hash;
    assert.equal((await handleGitHubWorkspace(req(send),url,'',env,'prod:one')).status,503);
    assert.equal((await listGitHubWrites(db,'prod:one'))[0].state,'pending');
  }finally{db.close();}
});
