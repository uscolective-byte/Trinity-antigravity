import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manageMetaModelApi, listAllIntegrations } from '../src/external-integrations.js';
import { secretInputSchema, verifyOpenAICompatible } from '../src/secret-vault.js';
import { runTool, ACCOUNT_CONNECTOR_TOOLS } from '../src/tools.js';
import { directChatTool } from '../src/fast-chat.js';
import { integrationReadiness } from '../src/integration-readiness.js';
import { trinityMasterStatus } from '../src/trinity-master-status.js';

test('manageMetaModelApi fails closed when MODEL_API_KEY is missing', async () => {
  const res = await manageMetaModelApi({}, 'agent:trinity', 'status');
  assert.equal(res.success, false);
  assert.equal(res.connected, false);
  assert.equal(res.verified, false);
  assert.equal(res.base_url, 'https://api.meta.ai/v1');
  assert.equal(res.team_id, '1701245438319479');
  assert.equal(res.project_id, '2233981087543924');
});

test('manageMetaModelApi lists models and executes chat + responses against https://api.meta.ai/v1', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    calls.push({ url: u, method: opts.method || 'GET', auth: opts.headers?.Authorization });
    if (u === 'https://api.meta.ai/v1/models') {
      return Response.json({
        data: [
          { id: 'muse-spark-1.3', owned_by: 'meta', created: 1760000000 },
          { id: 'muse-wonder-1.0', owned_by: 'meta', created: 1760000001 }
        ]
      });
    }
    if (u === 'https://api.meta.ai/v1/chat/completions') {
      return Response.json({
        model: 'muse-spark-1.3',
        choices: [{ message: { role: 'assistant', content: 'Muse Spark ready.' } }],
        usage: { total_tokens: 42 }
      });
    }
    if (u === 'https://api.meta.ai/v1/responses') {
      return Response.json({
        id: 'resp_meta_1',
        model: 'muse-spark-1.3',
        output_text: 'Responses API OK.'
      });
    }
    return Response.json({ error: { message: 'unexpected ' + u } }, { status: 400 });
  };

  try {
    const env = { MODEL_API_KEY: 'LLM|1701245438319479|test-meta-model-key' };

    const status = await manageMetaModelApi(env, 'agent:trinity', 'status');
    assert.equal(status.success, true);
    assert.equal(status.verified, true);
    assert.equal(status.models_count, 2);
    assert.equal(calls[0].auth, 'Bearer LLM|1701245438319479|test-meta-model-key');

    const chat = await manageMetaModelApi(env, 'agent:trinity', 'chat', { prompt: 'Ping' });
    assert.equal(chat.success, true);
    assert.equal(chat.text, 'Muse Spark ready.');

    const resp = await manageMetaModelApi(env, 'agent:trinity', 'responses', { input: 'Ping' });
    assert.equal(resp.success, true);
    assert.equal(resp.output_text, 'Responses API OK.');

    const verified = await verifyOpenAICompatible('https://api.meta.ai/v1/models', env.MODEL_API_KEY, 'meta_model_api');
    assert.equal(verified.connected, true);
    assert.ok(verified.models.includes('muse-spark-1.3'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('meta_model_manage is wired into tools, vault schema, fast-chat, inventories and UI', async () => {
  assert.equal(secretInputSchema.safeParse({ provider: 'meta_model_api', name: 'Meta Model API', secret: 'LLM|12345|abcdef123456' }).success, true);
  assert.equal(ACCOUNT_CONNECTOR_TOOLS.has('meta_model_manage'), true);

  const agent = { id: 'orchestrator', tools: ['meta_model_manage'] };
  await assert.rejects(
    runTool({}, agent, 'meta_model_manage', { action: 'status' }, { userRole: 'user' }),
    /overeného správcu/
  );
  const res = await runTool({}, agent, 'meta_model_manage', { action: 'status' }, { ownerMode: true, userEmail: 'owner@auru.space' });
  assert.equal(res.connected, false);
  assert.equal(res._evidence.effect, 'read');

  assert.deepEqual(directChatTool('stav meta model api', ['meta_model_manage']), { name: 'meta_model_manage', arguments: { action: 'status' } });

  const integrations = await listAllIntegrations({ MODEL_API_KEY: 'LLM|test|key12345' });
  const item = integrations.find(i => i.id === 'meta_model_api');
  assert.ok(item);
  assert.equal(item.status, 'configured');

  const readiness = integrationReadiness({}, { MODEL_API_KEY: 'LLM|test|key12345' });
  assert.equal(readiness.items.find(i => i.id === 'meta-model-api').configured, true);

  const master = trinityMasterStatus({ MODEL_API_KEY: 'LLM|test|key12345' }, null);
  assert.equal(master.credentials.meta_model_api.configured, true);
  assert.equal(master.credentials.meta_model_api.team_id, '1701245438319479');

  const html = fs.readFileSync(new URL('../public/assistant/chat.html', import.meta.url), 'utf8');
  assert.match(html, /<option value="meta_model_api">/);
  assert.match(html, /meta_model_manage/);
  assert.match(html, /1701245438319479/);
});
