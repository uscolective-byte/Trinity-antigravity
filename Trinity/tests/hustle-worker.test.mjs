import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/hustle-worker.js';
import { runHustleTrinityTask, getHustleRuntimeStatus } from '../src/linkedin-hustle.js';
import scout from '../src/hustle-scout-worker.js';

const request = (input, path = '/run') => new Request(`https://hustle.internal${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(input)
});

test('Trinity delegates web coding to the private Hustle Worker', async () => {
  const result = await runHustleTrinityTask({
    HUSTLE_SERVICE: {
      fetch(url, init) {
        return worker.fetch(new Request(url, init), {
          AI: {
            async run(_model, options) {
              assert.match(options.messages[0].content, /identifiers, filenames, comments, documentation, and technical explanations in English/);
              assert.match(options.messages[1].content, /Uprav kontaktný formulár/);
              return { response: 'Návrh zmeny formulára.' };
            }
          }
        });
      }
    }
  }, 'admin', { mode: 'code', prompt: 'Uprav kontaktný formulár' });

  assert.equal(result.ai_generated, true);
  assert.equal(result.output, 'Návrh zmeny formulára.');
});

test('Hustle Worker validates scope and reports template output when AI is unavailable', async () => {
  const response = await worker.fetch(request({ mode: 'proposal', prompt: 'Priprav ponuku na web' }), {});
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ai_generated, false);
  assert.ok(result.output.trim());
  const unsupported = await worker.fetch(request({ mode: 'linkedin_post', prompt: 'Priprav príspevok' }), {});
  assert.equal(unsupported.status, 400);
  const codeResponse = await worker.fetch(request({ mode: 'code', prompt: 'Uprav kontaktný formulár' }), {});
  const codeResult = await codeResponse.json();
  assert.equal(codeResult.ai_generated, false);
  assert.match(codeResult.output, /^## Implementation outline/);
});

test('a failing Hustle binding is reported to Trinity as unavailable', async () => {
  await assert.rejects(
    runHustleTrinityTask({ HUSTLE_SERVICE: { fetch: async () => new Response(null, { status: 502 }) } },
      'admin', { mode: 'proposal', prompt: 'Priprav ponuku na web' }),
    { status: 503 }
  );
});

test('AI drafts cannot report completed external actions without evidence', async () => {
  for (const claim of ['I have deployed the website.', 'I have executed the tests.', 'Payment was received.', 'Nasadil som web.']) {
    const result = await runHustleTrinityTask({ AI: { run: async () => ({ response: claim }) } }, 'admin', { mode: 'code', prompt: 'Build a website for a client' });
    assert.equal(result.ai_generated, false);
    assert.equal(result.generation_status, 'unsupported_claim_blocked');
    assert.equal(result.execution_status, 'not_executed');
    assert.equal(result.output_kind, 'draft');
    assert.ok(!result.output.includes(claim));
  }
});

test('older private worker cannot bypass draft evidence checks', async () => {
  const result = await runHustleTrinityTask({ HUSTLE_SERVICE: { fetch: async () => Response.json({ ok: true, mode: 'code', ai_generated: true, output: 'I have deployed the website.' }) } }, 'admin', { mode: 'code', prompt: 'Build a website for a client' });
  assert.equal(result.generation_status, 'unsupported_claim_blocked');
  assert.equal(result.execution_status, 'not_executed');
});

test('private worker health distinguishes configured AI from verified inference and checks scout reachability', async () => {
  const status = await getHustleRuntimeStatus({ HUSTLE_SERVICE: { fetch: (url, init) => worker.fetch(new Request(url, init), { HUSTLE_SCOUT: { fetch: (url, init) => scout.fetch(new Request(url, init)) }, AI: { run: async () => { throw Error('Health must not call AI'); } } }) } });
  assert.equal(status.status, 'reachable');
  assert.equal(status.scout_reachable, true);
  assert.equal(status.ai_configured, true);
  assert.equal(status.ai_inference_verified, false);
  assert.equal((await getHustleRuntimeStatus({})).status, 'not_configured');
  assert.equal((await getHustleRuntimeStatus({ HUSTLE_SERVICE: { fetch: async () => Response.json({ ok: true }) } })).status, 'invalid_response');
  const degraded = await getHustleRuntimeStatus({ HUSTLE_SERVICE: { fetch: (url, init) => worker.fetch(new Request(url, init), {}) } });
  assert.equal(degraded.status, 'degraded');
  assert.equal(degraded.scout_reachable, false);
});

test('private proposal handoff requires owner review and does not report external execution', async () => {
  const result = await (await worker.fetch(request({ mode: 'proposal', prompt: 'Prepare a proposal for a small website' }), {})).json();
  assert.equal(result.agent_handoff.approval_required, true);
  assert.equal(result.agent_handoff.external_action_performed, false);
  assert.deepEqual(result.agent_handoff.stages.map((stage) => stage.agent), ['planner', 'draft_writer', 'reviewer']);
  assert.equal(result.agent_handoff.stages.at(-1).status, 'owner_review_required');
});

test('unpriced proposal preserves scope without leaking a default price or checkout', async () => {
  const snapshot = { id: 'web', name: 'Web', price_eur: 490, delivery_days: 5, description: 'Web', checkout_url: 'https://example.com/pay' };
  const brief = { mode: 'proposal', prompt: 'Dopyt na web; termín a cenu ešte nedohodli.', offer_snapshot: snapshot };
  const draft = await runHustleTrinityTask({
    AI: { async run(_model, options) {
      assert.match(options.messages[1].content, /neuvádzaj sumu/);
      assert.doesNotMatch(options.messages[1].content, /490|example\.com/);
      return { response: 'Dodáme do 5 dní za 490 EUR: https://example.com/pay' };
    } }
  }, 'admin', brief);
  assert.equal(draft.generation_status, 'unapproved_terms_blocked');
  assert.equal(draft.offer, null);
  assert.doesNotMatch(draft.output, /490|example\.com/);
  const oldWorker = await runHustleTrinityTask({
    HUSTLE_SERVICE: { async fetch(_url, init) {
      const body = JSON.parse(init.body);
      assert.equal(body.offer_snapshot, undefined);
      assert.equal(body.checkout_url, undefined);
      return Response.json({ ok: true, mode: 'proposal', output: 'Cena 490 EUR.' });
    } }
  }, 'admin', brief);
  assert.equal(oldWorker.generation_status, 'unapproved_terms_blocked');
  assert.equal(oldWorker.offer, null);
  const priced = await runHustleTrinityTask({}, 'admin', { ...brief, proposal_terms: 'catalog_quote' });
  assert.match(priced.output, /490 EUR/);
  assert.match(priced.output, /example\.com\/pay/);
});
