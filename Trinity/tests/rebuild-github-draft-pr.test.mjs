import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDraftInput, createApprovedDraftPr} from '../src/rebuild-github-draft-pr.mjs';

const approvalId = '497633f2-7b2c-8191-a07b-5cdf50c16dc6';
const branch = 'trinity/draft-' + approvalId;
const full = 'uscolective-byte/Trinity-antigravity';
const path = 'docs/trinity/drafts/first-draft.md';
const baseSha = 'a'.repeat(40), commitSha = 'b'.repeat(40), blob = 'c'.repeat(40);
const env = {TRINITY_GITHUB_DRAFT_TOKEN:'isolated-test-token'};
const input = {approvalId,slug:'first-draft',title:'Draft title',markdown:'# Čistý návrh\n'};
const steps = [
  [200,{ref:'refs/heads/main',object:{type:'commit',sha:baseSha}}],
  [404,{message:'Not found'}],
  [201,{ref:'refs/heads/'+branch,object:{type:'commit',sha:baseSha}}],
  [201,{content:{path,type:'file',sha:blob},commit:{sha:commitSha,parents:[{sha:baseSha}]}}],
  [200,{sha:commitSha,parents:[{sha:baseSha}],files:[{filename:path,status:'added',sha:blob}]}],
  [201,{number:42,draft:true,state:'open',base:{ref:'main',repo:{full_name:full}},head:{ref:branch,sha:commitSha,repo:{full_name:full}},html_url:'https://github.com/'+full+'/pull/42'}],
];
const run = async (replacement = {}) => {
  const calls = [];
  const result = await createApprovedDraftPr(env,input,async (url,options) => {
    const index = calls.length;
    calls.push({url,...options});
    const step = replacement[index] ?? steps[index];
    if (step instanceof Error) throw step;
    return Response.json(step[1], {status:step[0]});
  });
  return {calls,result};
};

test('uses only fixed routes; adds one new Markdown file and submits a verified draft PR', async () => {
  const {calls,result} = await run();
  assert.equal(result.state,'draft_pr_verified');
  assert.equal(result.url,'https://github.com/'+full+'/pull/42');
  const endpoint = 'https://api.github.com/repos/'+full;
  assert.deepEqual(calls.map(c=>[c.method,c.url]), [
    ['GET',endpoint+'/git/ref/heads/main'],
    ['GET',endpoint+'/contents/'+path+'?ref='+baseSha],
    ['POST',endpoint+'/git/refs'],
    ['PUT',endpoint+'/contents/'+path],
    ['GET',endpoint+'/commits/'+commitSha],
    ['POST',endpoint+'/pulls'],
  ]);
  assert.ok(calls.every(c=>c.redirect === 'manual'));
  const added = JSON.parse(calls[3].body);
  assert.equal(added.branch,branch);
  assert.equal(Buffer.from(added.content,'base64').toString('utf8'),input.markdown);
  assert.equal(added.sha,undefined);
  assert.deepEqual(JSON.parse(calls[5].body).head,branch);
  assert.equal(JSON.parse(calls[5].body).draft,true);
});
test('rejects invalid scope or missing token without any request', async () => {
  const never = () => assert.fail('Unexpected request');
  assert.equal(normalizeDraftInput({...input,slug:'../x'}),null);
  assert.equal(normalizeDraftInput({...input,title:'Line\nBreak'}),null);
  assert.equal(normalizeDraftInput({...input,markdown:'x'.repeat(16001)}),null);
  assert.equal((await createApprovedDraftPr(env,{...input,approvalId:'main'},never)).state,'not_started');
  assert.equal((await createApprovedDraftPr({},input,never)).error,'not-configured');
});
test('halts on file collision, opaque branch result, and unverified commit changes', async () => {
  const collision = await run({1:[200,{}]});
  assert.equal(collision.result.error,'file-already-exists');
  assert.equal(collision.calls.length,2);
  const opaque = await run({2:[307,{}]});
  assert.equal(opaque.result.state,'indeterminate');
  assert.equal(opaque.calls.length,3);
  const otherFiles = await run({4:[200,{...steps[4][1],files:[{filename:'unrelated.md'}]}]});
  assert.equal(otherFiles.result.state,'commit_created');
  assert.equal(otherFiles.calls.length,5);
});
test('PR timeout or noncanonical receipt never retries, merges, or claims success', async () => {
  for (const final of [new Error('timeout'),[201,{...steps[5][1],html_url:'https://example.test/'}]]) {
    const r = await run({5:final});
    assert.equal(r.result.state,'indeterminate');
    assert.equal(r.result.lastVerified,'commit_created');
    assert.equal(r.result.commitSha,commitSha);
    assert.equal(r.calls.length,6);
    assert.equal(r.result.ok,false);
  }
});

test('theme changes only the fixed file using the expected old blob and generated palette source', async () => {
  const themePath = 'Trinity/src/rebuild-theme.mjs', old = 'd'.repeat(40);
  const responses = [
    steps[0], [200,{path:themePath,type:'file',sha:old}], steps[2],
    [200,{...steps[3][1],content:{path:themePath,type:'file',sha:blob}}],
    [200,{...steps[4][1],files:[{filename:themePath,status:'modified',sha:blob}]}], steps[5],
  ];
  const calls = [];
  const result = await createApprovedDraftPr(env,{kind:'theme',approvalId,accent:'violet',markdown:'not executed'},async (url,opts)=>{
    const [status,data]=responses[calls.length]; calls.push({url,...opts});
    return Response.json(data,{status});
  });
  assert.equal(result.ok,true);
  assert.match(calls[3].url,/\/contents\/Trinity\/src\/rebuild-theme\.mjs$/);
  const write=JSON.parse(calls[3].body);
  assert.equal(write.sha,old);
  assert.equal(write.branch,branch);
  assert.equal(Buffer.from(write.content,'base64').toString('utf8'),"export const themeAccent = '#7c3aed';\n");
  assert.equal(normalizeDraftInput({kind:'theme',accent:'url(evil)'}),null);
});
