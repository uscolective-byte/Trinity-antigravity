import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseTag,deploymentArgs} from '../scripts/deploy-with-tag.mjs';
const sha='a'.repeat(40);
const state={branch:'main',head:sha,approved:sha,remote:sha,dirty:''};
test('deployment tags bind a clean main tree to the reviewed SHA',()=>{
 assert.equal(releaseTag(state),sha);
 for(const change of [{dirty:'?? file'},{dirty:' M file'},{branch:'dev'},{approved:''},{remote:'b'.repeat(40)},{head:'a'.repeat(7)}])
   assert.throws(()=>releaseTag({...state,...change}));
});
test('fixed deployment target, exact tag, no override arguments',()=>{
 const args=['--tag',sha,'--var','TRINITY_OWNER_EMAILS:owner@example.test','--var','GOOGLE_OWNER_RECOVERY_EMAIL:owner@example.test'];
 const result=deploymentArgs(args,sha);
 assert.deepEqual(result.slice(0,6),['deploy','--config','wrangler.jsonc','--env=','--tag',sha]);
 for(const bad of [[],args.slice(0,2),[...args,'--tag','bad'],[...args,'--env','staging']])assert.throws(()=>deploymentArgs(bad,sha));
});
test('a recovery address cannot expand owner scope',()=>{
 const args=['--tag',sha,'--var','TRINITY_OWNER_EMAILS:owner@example.test','--var'];
 for(const address of ['other@example.test','x'])assert.throws(()=>deploymentArgs([...args,'GOOGLE_OWNER_RECOVERY_EMAIL:'+address],sha));
});
