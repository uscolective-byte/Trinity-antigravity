import test from 'node:test';
import assert from 'node:assert/strict';
import hustle from '../src/hustle-worker.js';
import planner from '../src/hustle-planner-worker.js';
import reviewer from '../src/hustle-reviewer-worker.js';
import outreach from '../src/hustle-outreach-worker.js';
const post = (path, body) => new Request('https://hustle.internal'+path, {
  method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
});
const binding = (w) => ({ fetch: (url, init) => w.fetch(new Request(url, init)) });
const env = { HUSTLE_PLANNER:binding(planner), HUSTLE_REVIEWER:binding(reviewer), HUSTLE_OUTREACH:binding(outreach) };

test('orchestrator calls distinct planner and reviewer for a draft', async () => {
  const res = await hustle.fetch(post('/run',{mode:'proposal',prompt:'Prepare a small site proposal'}),env);
  assert.equal(res.status,200);
  const draft = await res.json();
  assert.ok(draft.agent_handoff.plan.includes('confirm_scope'));
  assert.equal(draft.agent_handoff.specialist_review,'owner_review_required');
  assert.equal(draft.agent_handoff.external_action_performed,false);
});

test('outreach is never dispatched, and cross-channel consent, duplicates and suppression block it', async () => {
  const candidate = {channel:'email',contact_id:'contact-01',consent_channel:'linkedin',consent_ref:'ref-01',
    suppressed:true,already_contacted:true,draft:'A short proposed introduction.'};
  const blocked = await (await hustle.fetch(post('/outreach/check',candidate),env)).json();
  assert.deepEqual(blocked.blockers,['missing_channel_consent','suppressed','duplicate']);
  assert.equal(blocked.sent,false);
  const reviewed = await (await hustle.fetch(post('/outreach/check',{
    ...candidate, consent_channel:'email',suppressed:false,already_contacted:false
  }),env)).json();
  assert.equal(reviewed.verdict,'owner_review_required');
  assert.equal(reviewed.dispatch_enabled,false);
  assert.equal((await outreach.fetch(post('/send',candidate))).status,404);
});

test('reviewer blocks unsupported action claims', async () => {
  const response = await reviewer.fetch(new Request('https://specialist.internal/evaluate',post('/evaluate',{mode:'proposal',output:'I have deployed the website.'})));
  assert.equal((await response.json()).verdict,'blocked');
});
