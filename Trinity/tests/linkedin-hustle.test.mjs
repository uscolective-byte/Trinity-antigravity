import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import hustleWorker from '../src/hustle-worker.js';
import { join } from 'node:path';
import {
  validateLinkedInUrl,
  saveLinkedInConfig,
  verifyLinkedInConnection,
  publishLinkedInPost,
  beginLinkedInOAuth,
  finishLinkedInOAuth,
  addHustleProduct,
  deleteHustleProduct,
  getHustleProductCatalog,
  discoverHustleCustomers,
  pitchHustleCustomer,
  addHustleLead,
  updateHustleLeadStage,
  deleteHustleLead,
  getHustleOverview,
  runHustleTrinityTask,
  exportHustleProposalPdf,
  createHustleProspectDemo,
  handlePublicHustleDemoRoute,
  sendHustleOutreachEmail
} from '../src/linkedin-hustle.js';
import { runTool } from '../src/tools.js';

const TEST_VAULT_KEY = Buffer.alloc(32, 9).toString('base64url');

function createHustleMockEnv(extraEnv = {}) {
  const liRows = new Map();
  const oauthStates = new Map();
  const products = new Map();
  const leads = new Map();
  const posts = [];
  const secrets = new Map();

  const DB = {
    prepare(sql) {
      return {
        _args: [],
        bind(...args) { this._args = args; return this; },
        async run() {
          if (sql.includes('INSERT INTO ops_hustle_linkedin_oauth_states')) {
            const [state_hash, owner_id, redirect_uri, expires_at] = this._args;
            oauthStates.set(state_hash, { state_hash, owner_id, redirect_uri, status: 'pending', expires_at });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('UPDATE ops_hustle_linkedin_oauth_states')) {
            const [state_hash] = this._args;
            const row = oauthStates.get(state_hash);
            if (row) {
              if (sql.includes("status='exchanging'")) row.status = 'exchanging';
              else if (sql.includes("status='completed'")) row.status = 'completed';
              else if (sql.includes("status='failed'")) row.status = 'failed';
            }
            return { success: true, meta: { changes: row ? 1 : 0 } };
          }
          if (sql.includes('DELETE FROM ops_hustle_linkedin_oauth_states')) {
            const [now] = this._args;
            for (const [k, v] of oauthStates.entries()) {
              if (v.expires_at <= now) oauthStates.delete(k);
            }
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('INSERT INTO ops_hustle_products')) {
            const [id, owner_id, name, category, price_cents, delivery_days, description, checkout_url] = this._args;
            products.set(id, { id, owner_id, name, category, price_cents, delivery_days, description, checkout_url, active: 1, updated_at: new Date().toISOString() });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('DELETE FROM ops_hustle_products')) {
            const [id, owner_id] = this._args;
            const row = products.get(id);
            if (row && row.owner_id === owner_id) {
              products.delete(id);
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (sql.includes('INSERT INTO ops_hustle_linkedin')) {
            if (sql.includes('verified, last_verified_at')) {
              const [owner_id, author_urn, profile_name, profile_email, last_verified_at] = this._args;
              const prev = liRows.get(owner_id) || {};
              liRows.set(owner_id, {
                ...prev,
                owner_id,
                author_urn: author_urn || prev.author_urn || null,
                profile_name: profile_name || prev.profile_name || null,
                profile_email: profile_email || prev.profile_email || null,
                verified: 1,
                last_verified_at
              });
            } else {
              const [owner_id, profile_url, headline, author_urn, client_id] = this._args;
              const prev = liRows.get(owner_id) || {};
              liRows.set(owner_id, { ...prev, owner_id, profile_url, headline, author_urn, client_id });
            }
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('INSERT INTO ops_hustle_leads')) {
            const [id, owner_id, client_name, company, linkedin_url, service_id, value_cents, notes] = this._args;
            leads.set(id, { id, owner_id, client_name, company, linkedin_url, service_id, value_cents, stage: 'lead', payment_ref: null, notes, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('UPDATE ops_hustle_leads')) {
            const [stage, payment_ref, id, owner_id] = this._args;
            const row = leads.get(id);
            if (row && row.owner_id === owner_id) {
              row.stage = stage;
              if (payment_ref) row.payment_ref = payment_ref;
              row.updated_at = new Date().toISOString();
            }
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('DELETE FROM ops_hustle_leads')) {
            const [id, owner_id] = this._args;
            const row = leads.get(id);
            if (row && row.owner_id === owner_id) {
              leads.delete(id);
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (sql.includes('INSERT INTO ops_hustle_posts')) {
            const [id, owner_id, text, share_url, visibility, status, remote_post_id, error_message, published_at] = this._args;
            posts.unshift({ id, owner_id, platform: 'linkedin', text, share_url, visibility, status, remote_post_id, error_message, published_at, created_at: new Date().toISOString() });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes('UPDATE ops_hustle_linkedin_oauth_states') && sql.includes('RETURNING redirect_uri')) {
            const [state_hash, owner_id, now] = this._args;
            const row = oauthStates.get(state_hash);
            if (row && row.owner_id === owner_id && row.status === 'pending' && row.expires_at > now) {
              row.status = 'exchanging';
              return { redirect_uri: row.redirect_uri };
            }
            return null;
          }
          if (sql.includes('FROM ops_hustle_linkedin WHERE owner_id=?')) {
            return liRows.get(this._args[0]) || null;
          }
          if (sql.includes('FROM ops_hustle_leads WHERE id=? AND owner_id=?')) {
            const [id, owner_id] = this._args;
            const row = leads.get(id);
            return row && row.owner_id === owner_id ? row : null;
          }
          if (sql.includes('INSERT INTO ops_secret_vault')) {
            const [id, owner_id, provider, name, secret_ciphertext, secret_iv, secret_hint] = this._args;
            const row = { id, owner_id, provider, name, secret_ciphertext, secret_iv, secret_hint, status: 'stored', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
            secrets.set(`${owner_id}:${provider}`, row);
            return row;
          }
          if (sql.includes('FROM ops_secret_vault') && sql.includes('provider=?')) {
            const provider = this._args[0];
            for (const row of secrets.values()) {
              if (row.provider === provider && row.status !== 'revoked') return row;
            }
            return null;
          }
          if (sql.includes('ops_plugins')) {
            return { id: 'trading', installed: 1, enabled: 1 };
          }
          return null;
        },
        async all() {
          if (sql.includes('FROM ops_hustle_products')) {
            return { results: [...products.values()].filter((p) => p.owner_id === this._args[0] && p.active === 1) };
          }
          if (sql.includes('FROM ops_hustle_leads')) {
            return { results: [...leads.values()].filter((l) => l.owner_id === this._args[0]) };
          }
          if (sql.includes('FROM ops_hustle_posts')) {
            return { results: posts.filter((p) => p.owner_id === this._args[0]) };
          }
          if (sql.includes('ops_plugins')) {
            return { results: [{ id: 'trading', installed: 1, enabled: 1 }] };
          }
          return { results: [] };
        }
      };
    }
  };

  return { env: { DB, TRINITY_VAULT_KEY: TEST_VAULT_KEY, ...extraEnv }, liRows, oauthStates, products, leads, posts, secrets };
}

test('LinkedIn Hustle: validateLinkedInUrl accepts official HTTPS LinkedIn hosts only', () => {
  assert.equal(validateLinkedInUrl('https://www.linkedin.com/in/basterix'), 'https://www.linkedin.com/in/basterix');
  assert.equal(validateLinkedInUrl('https://linkedin.com/company/auru'), 'https://linkedin.com/company/auru');
  assert.equal(validateLinkedInUrl('http://www.linkedin.com/in/basterix'), null);
  assert.equal(validateLinkedInUrl('https://linkedin.com.evil.test/in/x'), null);
  assert.equal(validateLinkedInUrl('javascript:alert(1)'), null);
  assert.equal(validateLinkedInUrl('https://user:pw@linkedin.com/in/x'), null);
});

test('LinkedIn Hustle: saveLinkedInConfig encrypts token in Vault and verifyLinkedInConnection verifies live OAuth profile', async () => {
  const { env, secrets } = createHustleMockEnv();

  // Missing token fails honestly
  const noTok = await verifyLinkedInConnection(env, 'basterix');
  assert.equal(noTok.ok, false);
  assert.equal(noTok.status, 'missing_credentials');

  // Save config with encrypted token
  const saved = await saveLinkedInConfig(env, 'basterix', {
    profile_url: 'https://www.linkedin.com/in/ivan-sabo-basterix',
    headline: 'AI Architect & AppSec Engineer',
    access_token: 'AQV-synthetic-linkedin-oauth-token-1234567890'
  });
  assert.equal(saved.configured, true);
  assert.equal(saved.has_token, true);
  assert.equal(saved.token_stored_in_vault, true);
  assert.equal(JSON.stringify(saved).includes('AQV-synthetic-linkedin-oauth-token'), false);
  assert.ok(secrets.has('basterix:linkedin'));

  // Live verification via /v2/userinfo populates author_urn and profile_name
  const verified = await verifyLinkedInConnection(env, 'basterix', {
    fetchImpl: async (url, init) => {
      assert.equal(String(url), 'https://api.linkedin.com/v2/userinfo');
      assert.equal(init.headers.Authorization, 'Bearer AQV-synthetic-linkedin-oauth-token-1234567890');
      return Response.json({ sub: 'abc123XYZ', name: 'Ivan Sabo', email: 'saboivan2008@gmail.com' });
    }
  });
  assert.equal(verified.ok, true);
  assert.equal(verified.verified, true);
  assert.equal(verified.linkedin.author_urn, 'urn:li:person:abc123XYZ');
  assert.equal(verified.linkedin.profile_name, 'Ivan Sabo');

  // Invalid author_urn rejected
  await assert.rejects(
    saveLinkedInConfig(env, 'basterix', { author_urn: 'bad-urn' }),
    (err) => err.status === 400
  );
});

test('LinkedIn Hustle: publishLinkedInPost saves drafts honestly and publishes live with ugcPosts receipt', async () => {
  const { env } = createHustleMockEnv();

  // 1. Draft mode makes zero network calls
  let calls = 0;
  const draft = await publishLinkedInPost(env, 'basterix', {
    text: 'Ponúkam Full-Stack kódovanie a etický AppSec audit pre moderné SaaS projekty.',
    publish_live: false
  }, { fetchImpl: async () => { calls++; return new Response(); } });
  assert.equal(draft.ok, true);
  assert.equal(draft.published, false);
  assert.equal(draft.status, 'draft');
  assert.equal(calls, 0);

  // 2. publish_live=true without token fails honestly
  const missing = await publishLinkedInPost(env, 'basterix', {
    text: 'Pokus o publikovanie bez LinkedIn tokenu.',
    publish_live: true
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.published, false);
  assert.equal(missing.status, 'missing_credentials');

  // 3. publish_live=true with token + author_urn posts to /v2/ugcPosts
  await saveLinkedInConfig(env, 'basterix', {
    author_urn: 'urn:li:person:abc123XYZ',
    access_token: 'AQV-synthetic-linkedin-live-token-987654321'
  });

  const live = await publishLinkedInPost(env, 'basterix', {
    text: 'Potrebujete bezpečný web, API alebo AI agenta? Ozvite sa mi správou na LinkedIn.',
    share_url: 'https://auru.space',
    publish_live: true
  }, {
    fetchImpl: async (url, init) => {
      assert.equal(String(url), 'https://api.linkedin.com/v2/ugcPosts');
      assert.equal(init.method, 'POST');
      assert.equal(init.headers['X-Restli-Protocol-Version'], '2.0.0');
      const body = JSON.parse(init.body);
      assert.equal(body.author, 'urn:li:person:abc123XYZ');
      return new Response(JSON.stringify({ id: 'urn:li:share:99887766' }), {
        status: 201,
        headers: { 'x-restli-id': 'urn:li:share:99887766' }
      });
    }
  });
  assert.equal(live.ok, true);
  assert.equal(live.published, true);
  assert.equal(live.remote_post_id, 'urn:li:share:99887766');
  assert.equal(live._evidence.receipt_id, 'linkedin:urn:li:share:99887766');
});

test('LinkedIn Hustle: Lead pipeline requires payment_ref for paid status and separates pipeline vs verified_earned_eur', async () => {
  const { env } = createHustleMockEnv();

  const l1 = await addHustleLead(env, 'basterix', {
    client_name: 'Peter Novák',
    company: 'NovaTech s.r.o.',
    linkedin_url: 'https://www.linkedin.com/in/peter-novak',
    service_id: 'hustle-appsec-audit',
    value_eur: 390,
    notes: 'Záujem o OWASP AppSec audit'
  });
  const l2 = await addHustleLead(env, 'basterix', {
    client_name: 'Jana Kováčová',
    service_id: 'hustle-web-fullstack',
    value_eur: 490
  });

  // Paid without payment_ref must fail (Truth Policy 2.1)
  await assert.rejects(
    updateHustleLeadStage(env, 'basterix', l1.lead.id, { stage: 'paid' }),
    (err) => err.status === 400
  );

  // A manual reference records the deal value without verifying settlement.
  await updateHustleLeadStage(env, 'basterix', l1.lead.id, { stage: 'paid', payment_ref: 'SEPA-2026-001' });

  const overview = await getHustleOverview(env, 'basterix');
  assert.equal(overview.metrics.verified_earned_eur, null);
  assert.equal(overview.metrics.reported_paid_eur, 390);
  assert.equal(overview.metrics.payment_verification_status, 'not_connected');
  const reportedLead = overview.leads.find((lead) => lead.id === l1.lead.id);
  assert.equal(reportedLead.payment_verification_status, 'manual_reference_unverified');
  assert.equal(reportedLead.next_action, 'reconcile_payment');
  assert.equal(overview.metrics.pipeline_eur, 490);
  assert.equal(overview.offers.length, 4);

  const del = await deleteHustleLead(env, 'basterix', l2.lead.id);
  assert.equal(del.deleted, true);
});

test('LinkedIn Hustle: runHustleTrinityTask, tools.js wiring, and Hustle tab UI presence', async () => {
  const { env } = createHustleMockEnv({
    AI: {
      async run() {
        return { response: '```js\nexport const auditOk = true;\n```' };
      }
    }
  });

  const aiOut = await runHustleTrinityTask(env, 'basterix', {
    mode: 'appsec_audit',
    prompt: 'Skontroluj XSS a autorizáciu v mojom Express API'
  });
  assert.equal(aiOut.ok, true);
  assert.equal(aiOut.ai_generated, true);
  assert.match(aiOut.output, /auditOk/);

  // Without AI binding, returns honest non-AI structured template
  const tplOut = await runHustleTrinityTask({}, 'basterix', {
    mode: 'linkedin_post',
    prompt: 'Ponuka vývoja moderných webov a AI automatizácií'
  });
  assert.equal(tplOut.ok, true);
  assert.equal(tplOut.ai_generated, false);
  assert.equal(tplOut.can_publish_to_linkedin, true);

  // tools.js hustle_status works via trading plugin
  const agent = { id: 'business', tools: ['hustle_status', 'linkedin_post'] };
  const toolRes = await runTool(env, agent, 'hustle_status', {}, { ownerMode: true, ownerId: 'basterix' });
  assert.equal(toolRes.ok, true);
  assert.ok(Array.isArray(toolRes.offers));

  // UI assertions in chat.html and chat.js.txt
  const chatHtml = await readFile(new URL('../public/assistant/chat.html', import.meta.url), 'utf8');
  const chatJs = await readFile(new URL('../public/assistant/chat.js.txt', import.meta.url), 'utf8');
  assert.match(chatHtml, /data-view="hustle"/);
  assert.match(chatHtml, /id="hustle-view"/);
  assert.match(chatHtml, /id="hustle-ai-form"/);
  assert.match(chatHtml, /id="hustle-li-config-form"/);
  assert.match(chatHtml, /id="hustle-li-oauth-btn"/);
  assert.match(chatHtml, /id="hustle-li-client-secret"/);
  assert.match(chatHtml, /id="hustle-li-post-form"/);
  assert.match(chatHtml, /id="hustle-product-form"/);
  assert.match(chatHtml, /id="hustle-discover-city"/);
  assert.match(chatHtml, /id="hustle-pitch-box"/);
  assert.match(chatHtml, /id="hustle-lead-form"/);
  assert.match(chatJs, /loadHustleView/);
  assert.match(chatJs, /\/hustle\/linkedin\/oauth\/start/);
  assert.match(chatJs, /\/hustle\/linkedin\/post/);
  assert.match(chatJs, /\/hustle\/prospects\/discover/);
  assert.match(chatJs, /\/hustle\/prospects\/pitch/);
  assert.match(chatJs, /\/hustle\/products/);
  assert.match(chatJs, /\/hustle\/run/);
});

test('LinkedIn Hustle: real LinkedIn OAuth 2.0 start + callback encrypts secrets separately and verifies profile', async () => {
  const { env, secrets } = createHustleMockEnv();

  // Missing client_id / client_secret fails cleanly with 400
  const startReq = new Request('https://auru.space/api/assistant/hustle/linkedin/oauth/start');
  await assert.rejects(beginLinkedInOAuth(env, startReq, 'basterix'), (err) => err.status === 400);

  // Store client_id + client_secret (encrypted under linkedin_oauth, never linkedin access token)
  const cfg = await saveLinkedInConfig(env, 'basterix', {
    client_id: '78testclientid123',
    client_secret: 'WPL_AP1.supersecretclientvalue999'
  });
  assert.equal(cfg.oauth_ready, true);
  assert.equal(cfg.has_client_id, true);
  assert.equal(cfg.has_client_secret, true);
  assert.equal(cfg.has_token, false);
  assert.equal(cfg.client_secret_stored_in_vault, true);
  assert.ok(secrets.has('basterix:linkedin_oauth'));
  assert.equal(JSON.stringify(cfg).includes('supersecretclientvalue'), false);

  // Start OAuth generates 303 redirect to official LinkedIn authorization URL with CSRF cookie
  const redirectRes = await beginLinkedInOAuth(env, startReq, 'basterix');
  assert.equal(redirectRes.status, 303);
  const location = new URL(redirectRes.headers.get('Location'));
  assert.equal(location.origin, 'https://www.linkedin.com');
  assert.equal(location.pathname, '/oauth/v2/authorization');
  assert.equal(location.searchParams.get('client_id'), '78testclientid123');
  assert.equal(location.searchParams.get('redirect_uri'), 'https://auru.space/api/assistant/hustle/linkedin/oauth/callback');
  const state = location.searchParams.get('state');
  assert.ok(state && state.length >= 32);
  const setCookie = redirectRes.headers.get('Set-Cookie') || '';
  assert.match(setCookie, /trinity_li_oauth=/);

  // Forged state cookie rejected
  const forgedCb = new Request(`https://auru.space/api/assistant/hustle/linkedin/oauth/callback?code=abc123&state=${state}`, {
    headers: { Cookie: 'trinity_li_oauth=forgedstatevalue123456789012345678901234567890' }
  });
  await assert.rejects(finishLinkedInOAuth(env, forgedCb, 'basterix'), (err) => err.status === 401);

  // Valid callback exchanges code for token, stores in Vault, and verifies live /v2/userinfo
  const validCb = new Request(`https://auru.space/api/assistant/hustle/linkedin/oauth/callback?code=authcode_xyz&state=${state}`, {
    headers: { Cookie: `trinity_li_oauth=${state}` }
  });
  let exchanges = 0;
  const complete = () => finishLinkedInOAuth(env, validCb, 'basterix', {
    fetchImpl: async (url, init) => {
      if (String(url) === 'https://www.linkedin.com/oauth/v2/accessToken') {
        exchanges++;
        assert.equal(init.method, 'POST');
        assert.match(String(init.body), /grant_type=authorization_code/);
        assert.match(String(init.body), /code=authcode_xyz/);
        return Response.json({ access_token: 'AQV-real-exchanged-oauth-token-12345678', expires_in: 5184000 });
      }
      if (String(url) === 'https://api.linkedin.com/v2/userinfo') {
        assert.equal(init.headers.Authorization, 'Bearer AQV-real-exchanged-oauth-token-12345678');
        return Response.json({ sub: 'li_sub_777', name: 'Ivan Sabo', email: 'saboivan2008@gmail.com' });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }
  });
  const callbacks = await Promise.allSettled([complete(), complete()]);
  assert.equal(exchanges, 1);
  assert.equal(callbacks.filter(result => result.status === 'rejected' && result.reason.status === 401).length, 1);
  const finishRes = callbacks.find(result => result.status === 'fulfilled').value;
  assert.equal(finishRes.ok, true);
  assert.equal(finishRes.connected, true);
  assert.equal(finishRes.verified, true);
  assert.equal(finishRes.linkedin.author_urn, 'urn:li:person:li_sub_777');
  assert.equal(finishRes.linkedin.profile_name, 'Ivan Sabo');
  assert.ok(secrets.has('basterix:linkedin'));

  // Replay of same OAuth state is rejected
  await assert.rejects(finishLinkedInOAuth(env, validCb, 'basterix'), (err) => err.status === 401);
});

test('LinkedIn Hustle: custom products, city customer discovery, product pitching, and live LinkedIn campaign publish', async () => {
  const { env } = createHustleMockEnv();

  // 1. Add custom product and verify it appears in unified catalog & overview
  const createdProd = await addHustleProduct(env, 'basterix', {
    name: 'AI Rezervačný Asistent pre Gastro',
    category: 'ai_product',
    price_eur: 349,
    delivery_days: 4,
    description: 'AI asistent, ktorý prijíma rezervácie stolov 24/7 a posiela potvrdenia zákazníkom.',
    checkout_url: 'https://auru.space/pay/checkout/ai-gastro'
  });
  assert.equal(createdProd.ok, true);
  assert.equal(createdProd.product.source, 'custom');

  const catalog = await getHustleProductCatalog(env, 'basterix');
  assert.ok(catalog.some((p) => p.id === createdProd.product.id && p.price_eur === 349));

  // 2. Discover real customers in Bratislava (without needing GPS) and match products + LinkedIn links
  const discovered = await discoverHustleCustomers(env, 'basterix', {
    city: 'Bratislava',
    category: 'restaurants',
    radiusMeters: 2500
  }, {
    fetchImpl: async (url) => {
      assert.equal(String(url), 'https://overpass-api.de/api/interpreter');
      return Response.json({
        elements: [
          { type: 'node', id: 101, tags: { name: 'Bistro Dunaj', 'addr:city': 'Bratislava', email: 'info@bistrodunaj.sk' } },
          { type: 'way', id: 202, tags: { name: 'Ristorante Staré Mesto', website: 'https://staremesto.example.sk', phone: '+421900111222' } }
        ]
      });
    }
  });
  assert.equal(discovered.ok, true);
  assert.equal(discovered.location.label, 'Bratislava');
  assert.equal(discovered.total_found, 2);
  assert.equal(discovered.without_website_count, 1);

  const noWebCustomer = discovered.prospects[0];
  assert.equal(noWebCustomer.name, 'Bistro Dunaj');
  assert.equal(noWebCustomer.websiteListed, false);
  assert.equal(noWebCustomer.recommended_offer.id, 'hustle-web-fullstack');
  assert.match(noWebCustomer.linkedin_search_url, /^https:\/\/www\.linkedin\.com\/search\/results\/companies\//);
  assert.match(noWebCustomer.linkedin_people_search_url, /^https:\/\/www\.linkedin\.com\/search\/results\/people\//);

  const withWebCustomer = discovered.prospects[1];
  assert.equal(withWebCustomer.name, 'Ristorante Staré Mesto');
  assert.equal(withWebCustomer.websiteListed, true);
  assert.equal(withWebCustomer.recommended_offer.id, createdProd.product.id);

  // 3. Configure verified LinkedIn token and pitch customer + publish live LinkedIn product campaign
  await saveLinkedInConfig(env, 'basterix', {
    author_urn: 'urn:li:person:basterix777',
    access_token: 'AQV-synthetic-linkedin-campaign-token-123456'
  });

  const pitched = await pitchHustleCustomer(env, 'basterix', {
    client_name: noWebCustomer.name,
    company: noWebCustomer.name,
    city: 'Bratislava',
    email: 'info@bistrodunaj.sk',
    website_listed: false,
    source_url: noWebCustomer.sourceUrl,
    offer_id: createdProd.product.id,
    add_to_pipeline: true,
    publish_linkedin_campaign: true
  }, {
    fetchImpl: async (url, init) => {
      assert.equal(String(url), 'https://api.linkedin.com/v2/ugcPosts');
      const body = JSON.parse(init.body);
      assert.equal(body.author, 'urn:li:person:basterix777');
      assert.match(body.specificContent['com.linkedin.ugc.ShareContent'].shareCommentary.text, /AI Rezervačný Asistent pre Gastro/);
      return new Response(JSON.stringify({ id: 'urn:li:share:campaign-555' }), {
        status: 201,
        headers: { 'x-restli-id': 'urn:li:share:campaign-555' }
      });
    }
  });
  assert.equal(pitched.ok, true);
  assert.equal(pitched.offer.id, createdProd.product.id);
  assert.ok(pitched.lead && pitched.lead.id);
  assert.match(pitched.outreach.linkedin_dm, /AI Rezervačný Asistent pre Gastro/);
  assert.match(pitched.outreach.mailto_url, /^mailto:info%40bistrodunaj\.sk/);
  assert.equal(pitched.linkedin_campaign.published, true);
  assert.equal(pitched.linkedin_campaign.remote_post_id, 'urn:li:share:campaign-555');

  // 4. tools.js hustle_add_product & hustle_pitch_customer work via trading plugin
  const agent = { id: 'business', tools: ['hustle_add_product', 'hustle_pitch_customer'] };
  const toolProd = await runTool(env, agent, 'hustle_add_product', {
    name: 'Trinity Security Pack',
    category: 'appsec',
    price_eur: 299,
    delivery_days: 3,
    description: 'Kompletný bezpečnostný balík pre menšie firmy a e-shopy.'
  }, { ownerMode: true, ownerId: 'basterix' });
  assert.equal(toolProd.ok, true);

  const toolPitch = await runTool(env, agent, 'hustle_pitch_customer', {
    client_name: 'Kaviareň Korzo',
    city: 'Košice',
    offer_id: toolProd.product.id,
    add_to_pipeline: true,
    publish_linkedin_campaign: false
  }, { ownerMode: true, ownerId: 'basterix' });
  assert.equal(toolPitch.ok, true);
  assert.equal(toolPitch.offer.id, toolProd.product.id);

  // 5. Cleanup custom product
  const deleted = await deleteHustleProduct(env, 'basterix', createdProd.product.id);
  assert.equal(deleted.deleted, true);
});

test('LinkedIn Hustle: catalog and pitch enrich real PayPal/Revolut payment links from Mastermind KV', async () => {
  const kvStore = new Map([
    ['payments:commerce:accounts:v1', JSON.stringify({
      business_name: 'Ivan Sabo (Basterix)',
      account_type: 'personal',
      paypal_identifier: 'saboivan2008@gmail.com',
      revolut_url: 'https://revolut.me/isabo91',
      paypal_url: 'https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&business=saboivan2008%40gmail.com&currency_code=EUR',
      default_currency: 'EUR',
      note: 'Revolut'
    })],
    ['payments:paypal:products:v1', JSON.stringify({ products: [] })],
    ['payments:revolut-pro:products:v1', JSON.stringify({ products: [] })]
  ]);
  const Mastermind = {
    async get(key) { return kvStore.get(key) ?? null; },
    async put(key, val) { kvStore.set(key, val); }
  };
  const { env } = createHustleMockEnv({ Mastermind });
  const catalog = await getHustleProductCatalog(env, 'basterix');
  const webOffer = catalog.find((o) => o.id === 'hustle-web-fullstack');
  assert.ok(webOffer);
  assert.match(webOffer.paypal_url, /business=saboivan2008%40gmail\.com/);
  assert.match(webOffer.paypal_url, /amount=490\.00/);
  assert.equal(webOffer.revolut_url, 'https://revolut.me/isabo91');
  assert.equal(webOffer.hosted_checkout_url, 'https://auru.space/pay/checkout/web-na-kluc');
  assert.equal(webOffer.checkout_url, webOffer.paypal_url);

  const pitched = await pitchHustleCustomer(env, 'basterix', {
    client_name: 'Kaviareň Devín',
    city: 'Bratislava',
    website_listed: false,
    add_to_pipeline: false
  });
  assert.equal(pitched.ok, true);
  assert.match(pitched.payment_links.paypal, /saboivan2008%40gmail\.com/);
  assert.equal(pitched.payment_links.revolut, 'https://revolut.me/isabo91');
  assert.equal(pitched.payment_links.hosted_checkout, 'https://auru.space/pay/checkout/web-na-kluc');
  assert.equal(pitched.checkout_url, pitched.payment_links.paypal);
});

test('LinkedIn Hustle: runHustleTrinityTask forwards offer_snapshot and retries on AI fallback model', async () => {
  const { env } = createHustleMockEnv();
  const createdProd = await addHustleProduct(env, 'basterix', {
    name: 'AI Recepcia 24/7',
    category: 'ai_product',
    price_eur: 550,
    delivery_days: 5,
    description: 'Automatická AI recepcia pre kliniky a salóny.',
    checkout_url: 'https://auru.space/pay/checkout/ai-recepcia'
  });

  let forwardedPayload = null;
  const workerRes = await runHustleTrinityTask({
    ...env,
    HUSTLE_SERVICE: {
      async fetch(_url, init) {
        forwardedPayload = JSON.parse(init.body);
        return Response.json({ ok: true, mode: 'proposal', ai_generated: true, output: 'Ponuka pre AI Recepcia 24/7' });
      }
    }
  }, 'basterix', {
    mode: 'proposal',
    offer_id: createdProd.product.id,
    proposal_terms: 'catalog_quote',
    prompt: 'Priprav cenovú ponuku pre kliniku'
  });
  assert.equal(workerRes.ok, true);
  assert.equal(forwardedPayload.offer_snapshot.id, createdProd.product.id);
  assert.equal(forwardedPayload.offer_snapshot.price_eur, 550);
  assert.equal(forwardedPayload.checkout_url, 'https://auru.space/pay/checkout/ai-recepcia');

  // Fallback AI model retry on primary failure
  const triedModels = [];
  const fallbackRes = await runHustleTrinityTask({
    AI_MODEL: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    AI_FALLBACK_MODEL: '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
    AI: {
      async run(model) {
        triedModels.push(model);
        if (triedModels.length === 1) throw new Error('Primary rate limited');
        return { response: 'Fallback model vygeneroval návrh.' };
      }
    }
  }, 'basterix', { mode: 'linkedin_post', prompt: 'Príspevok o novom webe pre firmy' });
  assert.deepEqual(triedModels, ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct-fp8-fast']);
  assert.equal(fallbackRes.ai_generated, true);
  assert.equal(fallbackRes.model, '@cf/meta/llama-3.1-8b-instruct-fp8-fast');
});

test('Hustle: unpriced request can be revised and exported as a verifiable PDF without external effects', async () => {
  const stored = new Map();
  const { env } = createHustleMockEnv({ ARTIFACTS: {
    async put(key, bytes) { stored.set(key, Buffer.from(bytes)); }
  } });
  const calls = [];
  env.HUSTLE_SERVICE = { fetch: async (url, init) => {
    const input = JSON.parse(init.body);
    calls.push(input);
    assert.equal(input.offer_snapshot, undefined);
    assert.equal(input.checkout_url, undefined);
    return hustleWorker.fetch(new Request(url, init), { AI: { async run(_model, options) {
      const brief = options.messages.at(-1).content;
      return { response: brief.includes('Add optional tyre size')
        ? 'Draft scope: service list, opening hours and a request form with optional tyre size.'
        : 'Draft scope: service list, opening hours and a request form.' };
    } } });
  } };
  const brief = { mode: 'proposal', prompt: 'Create a service list, opening hours and a request form.',
    offer_snapshot: { id: 'web', name: 'Web', price_eur: 490, delivery_days: 5, description: 'Web', checkout_url: 'https://example.com/pay' } };
  const original = await runHustleTrinityTask(env, 'fixture-owner', brief);
  const revised = await runHustleTrinityTask(env, 'fixture-owner', {
    ...brief, prompt: 'Keep the existing scope: ' + original.output + ' Add optional tyre size.'
  });
  assert.equal(calls.length, 2);
  assert.match(calls[1].prompt, /service list, opening hours and a request form/);
  assert.match(revised.output, /service list, opening hours and a request form with optional tyre size/);
  for (const draft of [original, revised]) {
    assert.equal(draft.execution_backend, 'hustle-worker');
    assert.equal(draft.execution_status, 'not_executed');
    assert.equal(draft.offer, null);
    assert.equal(draft.agent_handoff.external_action_performed, false);
  }
  const pdfInput = { title: 'Revised unpriced draft', content: revised.output };
  for (const terms of [{price_eur:490}, {checkout_url:'https://example.com/pay'}, {content: 'Draft scope with an unauthorized price of 490 EUR.'}]) {
    await assert.rejects(exportHustleProposalPdf(env, 'fixture-owner', {...pdfInput, ...terms}), { status: 400 });
  }
  assert.equal(stored.size, 0);
  const pdf = await exportHustleProposalPdf(env, 'fixture-owner', pdfInput);
  const bytes = stored.get(pdf.artifact.path);
  assert.equal([...stored.keys()].filter((key) => key.endsWith('.pdf')).length, 1);
  assert.equal(pdf._evidence.receipt_id, 'pdf:' + pdf.artifact.id);
  assert.match(bytes.toString(), /^%PDF-1\.4/);
  const pdfText = [...bytes.toString().matchAll(/^\((.*)\) Tj$/gm)].map((match) => match[1]).join(' ');
  assert.match(pdfText, /service list, opening hours and a request form with optional tyre size/);
  assert.doesNotMatch(bytes.toString(), /490 EUR|example\.com/);
});

test('LinkedIn Hustle: exportHustleProposalPdf and createHustleProspectDemo create real R2 artifacts and public strict-CSP demo route', async () => {
  const r2Objects = new Map();
  const ARTIFACTS = {
    async put(key, body, opts) {
      const buf = typeof body === 'string' ? new TextEncoder().encode(body) : body;
      r2Objects.set(key, { key, body: buf, httpMetadata: opts?.httpMetadata, customMetadata: opts?.customMetadata, size: buf.byteLength });
    },
    async get(key) {
      return r2Objects.get(key) || null;
    }
  };
  const { env } = createHustleMockEnv({ ARTIFACTS });

  const pdfRes = await exportHustleProposalPdf(env, 'basterix', {
    proposal_terms: 'catalog_quote',
    title: 'Ponuka webu pre Bistro Dunaj',
    client_name: 'Bistro Dunaj',
    offer_name: 'Full-Stack Web na kľúč',
    price_eur: 490,
    checkout_url: 'https://auru.space/pay/checkout/web-na-kluc',
    content: 'Kompletný návrh moderného responzívneho webu s online rezerváciami a kontaktom.'
  });
  assert.equal(pdfRes.ok, true);
  assert.match(pdfRes.download_url, /^\/api\/assistant\/files\/.+\.pdf\?download=1$/);
  const storedPdf = r2Objects.get(pdfRes.artifact.path);
  assert.ok(storedPdf);
  assert.ok(new TextDecoder().decode(storedPdf.body.slice(0, 8)).startsWith('%PDF-1.4'));

  const demoRes = await createHustleProspectDemo(env, 'basterix', {
    client_name: 'Salón <script>alert(1)</script> Krása',
    category: 'salons',
    city: 'Bratislava',
    address: 'Hlavná 12',
    phone: '+421900123456',
    email: 'info@salon.sk'
  });
  assert.equal(demoRes.ok, true);
  assert.match(demoRes.public_url, /^https:\/\/auru\.space\/hustle-demo\/[a-z0-9-]+$/);

  // Public route serves escaped HTML with strict CSP and blocks XSS
  const publicReq = new Request(demoRes.public_url);
  const publicRes = await handlePublicHustleDemoRoute(publicReq, env);
  assert.equal(publicRes.status, 200);
  assert.match(publicRes.headers.get('Content-Security-Policy') || '', /default-src 'none'/);
  const html = await publicRes.text();
  assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Bratislava'));

  // Missing demo ID and traversal return 404 or null
  assert.equal((await handlePublicHustleDemoRoute(new Request('https://auru.space/hustle-demo/missing-demo-1234'), env)).status, 404);
  assert.equal(await handlePublicHustleDemoRoute(new Request('https://auru.space/hustle-demo/..%2Fsecret'), env), null);

  // Also works via tools.js hustle_create_demo
  const toolRes = await runTool(env, { id: 'business', tools: ['hustle_create_demo'] }, 'hustle_create_demo', {
    client_name: 'Kaviareň Mlyn',
    city: 'Košice'
  }, { ownerMode: true, ownerId: 'basterix' });
  assert.equal(toolRes.ok, true);
  assert.match(toolRes.public_url, /^https:\/\/auru\.space\/hustle-demo\//);
});

test('LinkedIn Hustle: sendHustleOutreachEmail respects Truth Policy 2.1 when unconfigured and updates lead stage on verified Resend receipt', async (t) => {
  const { env, leads } = createHustleMockEnv();
  const createdLead = await addHustleLead(env, 'basterix', {
    client_name: 'Autoservis Plus',
    service_id: 'hustle-web-fullstack',
    value_eur: 490
  });

  // 1. Missing RESEND_API_KEY fails honestly and keeps lead in 'lead' stage
  const unconfigured = await sendHustleOutreachEmail(env, 'basterix', {
    to: 'servis@example.sk',
    subject: 'Návrh nového webu pre Autoservis Plus',
    body: 'Dobrý deň, pripravili sme pre vás návrh moderného webu.',
    lead_id: createdLead.lead.id
  });
  assert.equal(unconfigured.ok, false);
  assert.equal(unconfigured.sent, false);
  assert.equal(unconfigured.status, 'not_configured');
  assert.match(unconfigured.mailto_url, /^mailto:servis%40example\.sk/);
  assert.equal(leads.get(createdLead.lead.id).stage, 'lead');

  // 2. With RESEND_API_KEY + verified 200 response from api.resend.com, returns receipt and moves stage to 'contacted'
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(String(url), 'https://api.resend.com/emails');
    assert.equal(init.headers.Authorization, 'Bearer re_test_key_123456');
    return Response.json({ id: 're_msg_998877' }, { status: 200 });
  });
  const sent = await sendHustleOutreachEmail({ ...env, RESEND_API_KEY: 're_test_key_123456' }, 'basterix', {
    to: 'servis@example.sk',
    subject: 'Návrh nového webu pre Autoservis Plus',
    body: 'Dobrý deň, pripravili sme pre vás návrh moderného webu.',
    lead_id: createdLead.lead.id
  });
  assert.equal(sent.ok, true);
  assert.equal(sent.sent, true);
  assert.equal(sent.receipt_id, 're_msg_998877');
  assert.equal(sent.lead_updated, true);
  assert.equal(leads.get(createdLead.lead.id).stage, 'contacted');
});

test('LinkedIn Hustle: discoverHustleCustomers turns timeouts/aborts into clean 503 HttpError and UI has new controls', async () => {
  const { env } = createHustleMockEnv();
  await assert.rejects(
    discoverHustleCustomers(env, 'basterix', { city: 'Bratislava', category: 'cafes', radiusMeters: 2000 }, {
      fetchImpl: async () => { throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); }
    }),
    (err) => err.status === 503
  );

  const chatHtml = await readFile(new URL('../public/assistant/chat.html', import.meta.url), 'utf8');
  const chatJs = await readFile(new URL('../public/assistant/chat.js.txt', import.meta.url), 'utf8');
  assert.match(chatHtml, /id="hustle-export-pdf-btn"/);
  assert.match(chatHtml, /id="hustle-pitch-send-email"/);
  assert.match(chatHtml, /id="hustle-pitch-build-demo"/);
  assert.match(chatHtml, /id="hustle-pitch-export-pdf"/);
  assert.match(chatHtml, /id="hustle-pitch-pay-links"/);
  assert.match(chatJs, /\/hustle\/prospects\/demo/);
  assert.match(chatJs, /\/hustle\/outreach\/email/);
  assert.match(chatJs, /\/hustle\/proposal\/pdf/);
});


