import test from 'node:test';
import assert from 'node:assert/strict';
import {backgroundReport, runBackgroundCycle} from '../src/background-cycle.mjs';

function fixture() {
  let details;
  const DB = {prepare:()=>({
    bind: value => ({run:async()=>{details=value; return {success:true};}}),
    first:async()=>({details}),
  })};
  const calls = [];
  const tasks = {};
  for (const name of ['health','incident','brain','evolution','scan']) {
    tasks[name] = async () => {
      calls.push(name);
      return name === 'health' ? {healthy:true} : {status:'checked'};
    };
  }
  return {DB,calls,tasks};
}
const tick = {cron:'*/30 * * * *',scheduledTime:1800000000000};
test('daily health triggers do not duplicate analysis', async()=>{
  for (const cron of ['0 0 * * *','0 11 * * *']) {
    const {DB,calls,tasks}=fixture();
    await runBackgroundCycle({DB},{cron},tasks);
    assert.deepEqual(calls,['health','incident']);
    assert.match(await backgroundReport(DB),/neviem overiť/);
  }
});
test('failed health skips incident, preserves analysis and sanitized evidence',async()=>{
  const {DB,calls,tasks}=fixture();
  tasks.health=async()=>{throw Error('private data');};
  await assert.rejects(runBackgroundCycle({DB},tick,tasks),/failed: health/);
  assert.deepEqual(calls,['brain','evolution','scan']);
  const report=await backgroundReport(DB);
  assert.match(report,/failed\nIncidenty: skipped/);
  assert.doesNotMatch(report,/private data/);
});
test('cycle reports configured skips without claiming execution',async()=>{
  const {DB,calls,tasks}=fixture();
  tasks.scan=async()=>({status:'not_configured'});
  await runBackgroundCycle({DB},tick,tasks);
  assert.deepEqual(calls,['health','incident','brain','evolution']);
  assert.match(await backgroundReport(DB),/not_configured/);
});

test('failed proposal cannot be reported as prepared',async()=>{
  const {DB,tasks}=fixture();
  tasks.scan=async()=>({status:'proposal_prepared',proposal:{status:'failed',error:'private data'}});
  await assert.rejects(runBackgroundCycle({DB},tick,tasks),/failed: scan/);
  const report=await backgroundReport(DB);
  assert.match(report,/Kontrola kódu: failed/);
  assert.doesNotMatch(report,/private data|proposal_prepared/);
});
