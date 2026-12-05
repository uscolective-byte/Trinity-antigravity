import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manageRailway, manageKraken, listAllIntegrations } from '../src/external-integrations.js';
import { verifyRailway, verifyKraken, parseKrakenCredential, secretInputSchema } from '../src/secret-vault.js';
import { runTool, requiresVerifiedAdminForIntegrationTool, ACCOUNT_CONNECTOR_TOOLS } from '../src/tools.js';
import { directChatTool } from '../src/fast-chat.js';
import { integrationReadiness } from '../src/integration-readiness.js';
import { trinityMasterStatus } from '../src/trinity-master-status.js';

const TEST_KRAKEN_SECRET_B64 = Buffer.from('trinity-kraken-test-secret-bytes-0123456789').toString('base64');

test('manageRailway fails closed when token is missing', async () => {
  const res = await manageRailway({}, 'agent:trinity', 'status');
  assert.equal(res.success, false);
  assert.equal(res.connected, false);
  assert.equal(res.verified, false);
  assert.match(res.message, /Secret Vault/);
});

test('manageRailway executes GraphQL v2 status, list_projects, get_project, list_deployments, redeploy and restart_deployment', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, opts = {}) => {
    const body = JSON.parse(String(opts.body || '{}'));
    calls.push({ url: String(url), query: body.query, variables: body.variables, auth: opts.headers?.Authorization });
    if (body.query.includes('me {')) {
      return Response.json({ data: { me: { id: 'usr_rw_1', name: 'Basterix', email: 'owner@auru.space' } } });
    }
    if (body.query.includes('projects(first:')) {
      return Response.json({
        data: {
          projects: {
            edges: [{
              node: {
                id: 'prj_rw_1',
                name: 'trinity-cloud-runner',
                description: 'Backend runner',
                createdAt: '2026-11-01T00:00:00Z',
                updatedAt: '2026-12-04T00:00:00Z',
                services: { edges: [{ node: { id: 'svc_1', name: 'api' } }] },
                environments: { edges: [{ node: { id: 'env_1', name: 'production' } }] }
              }
            }]
          }
        }
      });
    }
    if (body.query.includes('project(id:')) {
      return Response.json({
        data: {
          project: {
            id: 'prj_rw_1',
            name: 'trinity-cloud-runner',
            description: 'Backend runner',
            createdAt: '2026-11-01T00:00:00Z',
            updatedAt: '2026-12-04T00:00:00Z',
            services: { edges: [{ node: { id: 'svc_1', name: 'api' } }] },
            environments: { edges: [{ node: { id: 'env_1', name: 'production' } }] }
          }
        }
      });
    }
    if (body.query.includes('deployments(input:')) {
      return Response.json({
        data: {
          deployments: {
            edges: [{
              node: {
                id: 'dep_rw_1',
                status: 'SUCCESS',
                staticUrl: 'trinity-runner.up.railway.app',
                createdAt: '2026-12-04T01:00:00Z',
                updatedAt: '2026-12-04T01:02:00Z'
              }
            }]
          }
        }
      });
    }
    if (body.query.includes('deploymentRedeploy')) {
      return Response.json({ data: { deploymentRedeploy: { id: 'dep_rw_2', status: 'DEPLOYING', createdAt: '2026-12-04T02:00:00Z' } } });
    }
    if (body.query.includes('deploymentRestart')) {
      return Response.json({ data: { deploymentRestart: true } });
    }
    return Response.json({ errors: [{ message: 'Unexpected query' }] }, { status: 400 });
  };

  try {
    const env = { RAILWAY_API_TOKEN: 'rw-test-token-123456' };

    const status = await manageRailway(env, 'agent:trinity', 'status');
    assert.equal(status.success, true);
    assert.equal(status.verified, true);
    assert.equal(status.user.id, 'usr_rw_1');
    assert.equal(calls[0].auth, 'Bearer rw-test-token-123456');

    const projects = await manageRailway(env, 'agent:trinity', 'list_projects', { limit: 10 });
    assert.equal(projects.success, true);
    assert.equal(projects.projects[0].name, 'trinity-cloud-runner');
    assert.equal(projects.projects[0].services[0].name, 'api');

    const project = await manageRailway(env, 'agent:trinity', 'get_project', { projectId: 'prj_rw_1' });
    assert.equal(project.success, true);
    assert.equal(project.project.id, 'prj_rw_1');

    const deployments = await manageRailway(env, 'agent:trinity', 'list_deployments', { projectId: 'prj_rw_1' });
    assert.equal(deployments.success, true);
    assert.equal(deployments.deployments[0].url, 'https://trinity-runner.up.railway.app');

    const redeploy = await manageRailway(env, 'agent:trinity', 'redeploy', { deploymentId: 'dep_rw_1' });
    assert.equal(redeploy.success, true);
    assert.equal(redeploy.deployment.id, 'dep_rw_2');

    const restart = await manageRailway(env, 'agent:trinity', 'restart_deployment', { deploymentId: 'dep_rw_2' });
    assert.equal(restart.success, true);
    assert.equal(restart.restarted, true);

    const verified = await verifyRailway('rw-test-token-123456');
    assert.equal(verified.connected, true);
    assert.equal(verified.permission_verified, 'me:read');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('manageKraken serves public market actions and HMAC-SHA512 signed private account actions', async () => {
  const originalFetch = globalThis.fetch;
  const recorded = [];

  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    recorded.push({ url: u, method: opts.method || 'GET', headers: opts.headers || {} });
    if (u.includes('/0/public/SystemStatus')) {
      return Response.json({ error: [], result: { status: 'online', timestamp: '2026-12-05T00:00:00Z' } });
    }
    if (u.includes('/0/public/Ticker')) {
      return Response.json({
        error: [],
        result: {
          XXBTZEUR: { a: ['92000.0', '1', '1'], b: ['91990.0', '1', '1'], c: ['91995.0', '0.1'], v: ['100', '1250'], h: ['93000', '93500'], l: ['90000', '89500'] }
        }
      });
    }
    if (u.includes('/0/public/Assets')) {
      return Response.json({ error: [], result: { XXBT: { altname: 'XBT', aclass: 'currency', decimals: 10, status: 'enabled' } } });
    }
    if (u.includes('/0/public/OHLC')) {
      return Response.json({ error: [], result: { XXBTZEUR: [[1700000000, '91000', '92500', '90500', '92000', '91800', '55.2', 120]], last: 1700000000 } });
    }
    if (u.includes('/0/private/Balance')) {
      return Response.json({ error: [], result: { ZEUR: '1250.50', XXBT: '0.0250' } });
    }
    if (u.includes('/0/private/TradeBalance')) {
      return Response.json({ error: [], result: { eb: '3550.00', tb: '3550.00', m: '0.00' } });
    }
    if (u.includes('/0/private/OpenOrders')) {
      return Response.json({
        error: [],
        result: {
          open: {
            'OABCD-12345-EFGH': {
              status: 'open',
              descr: { pair: 'XBTEUR', type: 'buy', ordertype: 'limit', price: '85000.0' },
              vol: '0.01',
              vol_exec: '0.00'
            }
          }
        }
      });
    }
    if (u.includes('/0/private/CancelOrder')) {
      return Response.json({ error: [], result: { count: 1 } });
    }
    return Response.json({ error: ['EGeneral:Unknown method'] }, { status: 400 });
  };

  try {
    // Unconfigured account fails closed while reporting public status
    const unconf = await manageKraken({}, 'agent:trinity', 'status');
    assert.equal(unconf.success, false);
    assert.equal(unconf.connected, false);
    assert.equal(unconf.public_api_reachable, true);
    assert.equal(unconf.market_status, 'online');

    // Public endpoints
    const sys = await manageKraken({}, 'agent:trinity', 'system_status');
    assert.equal(sys.success, true);
    assert.equal(sys.market_status, 'online');

    const tick = await manageKraken({}, 'agent:trinity', 'ticker', { pair: 'XXBTZEUR' });
    assert.equal(tick.success, true);
    assert.equal(tick.tickers.XXBTZEUR.last, '91995.0');

    const assets = await manageKraken({}, 'agent:trinity', 'assets', { asset: 'XXBT' });
    assert.equal(assets.success, true);
    assert.equal(assets.assets[0].altname, 'XBT');

    const ohlc = await manageKraken({}, 'agent:trinity', 'ohlc', { pair: 'XXBTZEUR', interval: 60 });
    assert.equal(ohlc.success, true);
    assert.equal(ohlc.candles[0].close, '92000');

    // Authenticated endpoints with HMAC-SHA512 signature
    const env = { KRAKEN_API_KEY: 'kraken-test-api-key', KRAKEN_API_SECRET: TEST_KRAKEN_SECRET_B64 };

    const status = await manageKraken(env, 'agent:trinity', 'status');
    assert.equal(status.success, true);
    assert.equal(status.verified, true);
    assert.equal(status.assets_count, 2);

    const privCall = recorded.find(r => r.url.includes('/0/private/Balance'));
    assert.equal(privCall.headers['API-Key'], 'kraken-test-api-key');
    assert.match(privCall.headers['API-Sign'], /^[A-Za-z0-9+/=]{60,}$/);

    const bal = await manageKraken(env, 'agent:trinity', 'balance');
    assert.equal(bal.success, true);
    assert.equal(bal.balances.ZEUR, '1250.50');

    const tb = await manageKraken(env, 'agent:trinity', 'trade_balance', { asset: 'ZEUR' });
    assert.equal(tb.success, true);
    assert.equal(tb.trade_balance.eb, '3550.00');

    const orders = await manageKraken(env, 'agent:trinity', 'open_orders');
    assert.equal(orders.success, true);
    assert.equal(orders.orders[0].txid, 'OABCD-12345-EFGH');

    const cancel = await manageKraken(env, 'agent:trinity', 'cancel_order', { txid: 'OABCD-12345-EFGH' });
    assert.equal(cancel.success, true);
    assert.equal(cancel.cancelled_count, 1);

    // secret-vault helpers
    assert.ok(parseKrakenCredential(`kraken-key:${TEST_KRAKEN_SECRET_B64}`));
    const verified = await verifyKraken(JSON.stringify({ api_key: 'kraken-test-api-key', api_secret: TEST_KRAKEN_SECRET_B64 }));
    assert.equal(verified.connected, true);
    assert.equal(verified.permission_verified, 'account:balance');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('railway_manage and kraken_manage are wired into tools, vault schema, fast-chat, status inventories and UI', async () => {
  assert.equal(secretInputSchema.safeParse({ provider: 'railway', name: 'Railway Prod', secret: 'rw-secret-token-12345' }).success, true);
  assert.equal(secretInputSchema.safeParse({ provider: 'kraken', name: 'Kraken Main', secret: `key:${TEST_KRAKEN_SECRET_B64}` }).success, true);

  assert.equal(ACCOUNT_CONNECTOR_TOOLS.has('railway_manage'), true);
  assert.equal(ACCOUNT_CONNECTOR_TOOLS.has('kraken_manage'), true);

  assert.equal(requiresVerifiedAdminForIntegrationTool('railway_manage', { action: 'status' }), false);
  assert.equal(requiresVerifiedAdminForIntegrationTool('railway_manage', { action: 'redeploy' }), true);
  assert.equal(requiresVerifiedAdminForIntegrationTool('railway_manage', { action: 'restart_deployment' }), true);

  assert.equal(requiresVerifiedAdminForIntegrationTool('kraken_manage', { action: 'ticker' }), false);
  assert.equal(requiresVerifiedAdminForIntegrationTool('kraken_manage', { action: 'balance' }), false);
  assert.equal(requiresVerifiedAdminForIntegrationTool('kraken_manage', { action: 'cancel_order' }), true);

  const agent = { id: 'orchestrator', tools: ['railway_manage', 'kraken_manage'] };
  await assert.rejects(
    runTool({}, agent, 'railway_manage', { action: 'status' }, { userRole: 'user' }),
    /overeného správcu/
  );
  const rwRes = await runTool({}, agent, 'railway_manage', { action: 'status' }, { ownerMode: true, userEmail: 'owner@auru.space' });
  assert.equal(rwRes.connected, false);
  assert.equal(rwRes._evidence.effect, 'read');

  assert.deepEqual(directChatTool('stav railway', ['railway_manage']), { name: 'railway_manage', arguments: { action: 'status' } });
  assert.deepEqual(directChatTool('stav kraken', ['kraken_manage']), { name: 'kraken_manage', arguments: { action: 'status' } });

  const integrations = await listAllIntegrations({
    RAILWAY_API_TOKEN: 'rw-token',
    KRAKEN_API_KEY: 'kr-key',
    KRAKEN_API_SECRET: TEST_KRAKEN_SECRET_B64,
    ANTHROPIC_API_KEY: 'ant-key',
    VERCEL_TOKEN: 'vc-key'
  });
  for (const id of ['cloudflare', 'vercel', 'railway', 'kraken', 'github', 'openai', 'gemini', 'anthropic', 'copilot', 'codex', 'antigravity', 'google_cloud', 'google_ai_studio', 'local_bridge', 'firecrawl']) {
    assert.ok(integrations.some(i => i.id === id), `Missing integration ${id} in listAllIntegrations`);
  }
  assert.equal(integrations.find(i => i.id === 'railway').status, 'configured');
  assert.equal(integrations.find(i => i.id === 'kraken').status, 'configured');

  const readiness = integrationReadiness({}, { RAILWAY_API_TOKEN: 'rw-token', ANTHROPIC_API_KEY: 'ant-key' });
  assert.equal(readiness.live_verified, false);
  assert.equal(readiness.items.find(i => i.id === 'railway').configured, true);
  assert.equal(readiness.items.find(i => i.id === 'kraken').configured, false);

  const master = trinityMasterStatus({ RAILWAY_API_TOKEN: 'rw-token', firecrawl: 'fc-key' }, null);
  assert.equal(master.credentials.railway.configured, true);
  assert.equal(master.credentials.firecrawl.configured, true);
  assert.equal(master.credentials.kraken.configured, false);
  assert.equal(master.safety.secrets_read, false);

  const html = fs.readFileSync(new URL('../public/assistant/chat.html', import.meta.url), 'utf8');
  assert.match(html, /<option value="railway">/);
  assert.match(html, /<option value="kraken">/);
  assert.match(html, /railway_manage/);
  assert.match(html, /kraken_manage/);
});
