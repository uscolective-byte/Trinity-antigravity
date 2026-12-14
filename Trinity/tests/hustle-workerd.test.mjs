import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare,convertV4MiniflareOptions } from 'miniflare';
async function bundle(name) {
  const entry = fileURLToPath(new URL('../src/' + name, import.meta.url));
  const result = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral',
    external: ['node:*', 'cloudflare:*'], write: false });
  return result.outputFiles[0].text;
}

test('Hustle and Scout use a private binding in workerd and discard unverified claims', async () => {
const worker=(name,script,rest={})=>({name,modules:true,script,compatibilityDate:'2026-10-11',compatibilityFlags:['nodejs_compat'],...rest});
const runtime=new Miniflare(convertV4MiniflareOptions({workers:[
worker('hustle',await bundle('hustle-worker.js'),{serviceBindings:{HUSTLE_SCOUT:{name:'scout'},HUSTLE_PLANNER:{name:'planner'},HUSTLE_REVIEWER:{name:'reviewer'},HUSTLE_OUTREACH:{name:'outreach'}}}),
worker('planner',await bundle('hustle-planner-worker.js')),
worker('reviewer',await bundle('hustle-reviewer-worker.js')),
worker('outreach',await bundle('hustle-outreach-worker.js')),
worker('scout',await bundle('hustle-scout-worker.js'),{outboundService:async req=>{
 assert.equal(new URL(req.url).hostname,'overpass-api.de');
 return Response.json({elements:[{type:'node',id:123,tags:{name:'Fixture Cafe'}}]});
}})
]}));
try {
 const w=await runtime.getWorker('hustle');
 const call=(path,input)=>w.fetch('http://localhost'+path,input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{});
 const health=await (await call('/health')).json();
 assert.equal(health.scout_reachable,true);
 assert.equal((await call('/discover',{category:'cafes', latitude:48.2, longitude:17.1, radiusMeters:15000})).status,400);
 const listing=await (await call('/discover',{category:'cafes', latitude:48.2, longitude:17.1, radiusMeters:1500})).json();
 assert.equal(listing.businesses[0].sourceUrl,'https://www.openstreetmap.org/node/123');
 assert.equal(listing.evidence.website_status_verified,false);
 const draft=await (await call('/run',{mode:'proposal',prompt:'Prepare an implementation proposal for a small website'})).json();
 assert.equal(draft.agent_handoff.approval_required,true);
 assert.equal(draft.agent_handoff.external_action_performed,false);
 assert.equal(draft.agent_handoff.specialist_review,'owner_review_required');
 assert.ok(draft.agent_handoff.plan.includes('confirm_scope'));
 const denied=await (await call('/outreach/check',{channel:'email',contact_id:'fixture-1',suppressed:false,already_contacted:false,draft:'A draft for owner review.'})).json();
 assert.equal(denied.sent,false);
 assert.deepEqual(denied.blockers,['missing_channel_consent']);
} finally { await runtime.dispose(); }
});
