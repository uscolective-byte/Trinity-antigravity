import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  collectUnifiedSyncState,
  synchronizeUnifiedEcosystem,
  formatUnifiedSyncSummary,
  CANONICAL_DOMAINS,
  FLEET_SERVICE_BINDINGS
} from '../src/unified-sync.js';
import { directChatTool, FAST_TOOLS } from '../src/fast-chat.js';
import { TOOL_SCHEMAS, TOOL_HELP } from '../src/tools.js';
import { AGENTS } from '../src/registry.js';

function createMemoryKv() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.get(k) ?? null; },
    async put(k, v) { store.set(k, v); }
  };
}

test('synchronizeUnifiedEcosystem persists shared state across PC_STATE, Mastermind, D1 and verifies OMNI_BRIDGE_SERVICE', async () => {
  const pcState = createMemoryKv();
  const mastermind = createMemoryKv();
  const d1Events = [];
  const telegramPayloads = [];

  const env = {
    TRINITY_ENV: 'production',
    PC_STATE: pcState,
    Mastermind: mastermind,
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              async run() {
                d1Events.push({ sql, args });
                return { success: true };
              }
            };
          }
        };
      }
    },
    OMNI_BRIDGE_SERVICE: {
      async fetch(url, init) {
        if (String(url).endsWith('/health')) {
          return Response.json({
            ok: true,
            version: '2.2.0',
            mcpUrl: 'https://auru.space/mcp',
            telegramConnected: true,
            registeredProvidersCount: 17,
            configuredProvidersCount: 11,
            registeredProviders: ['trinity-mcp', 'telegram', 'openai'],
            configuredProviders: ['trinity-mcp', 'telegram', 'openai']
          });
        }
        if (String(url).endsWith('/invoke')) {
          telegramPayloads.push(JSON.parse(init.body));
          return Response.json({ ok: true, provider: 'telegram', action: 'send' });
        }
        return new Response(null, { status: 404 });
      }
    },
    CORE: { async fetch() { return new Response('ok'); } },
    AURA_ARCHITECT: { async fetch() { return new Response('ok'); } }
  };

  const res = await synchronizeUnifiedEcosystem(env, {
    host: 'auru.dev',
    trigger: 'test-sync',
    note: 'Full unified sync check',
    broadcastTelegram: true
  });

  assert.equal(res.ok, true);
  assert.equal(res.synchronized, true);
  assert.deepEqual(res.domains, CANONICAL_DOMAINS);
  assert.equal(res.agents.total, AGENTS.length);
  assert.equal(res.fleet.defined_bindings, FLEET_SERVICE_BINDINGS.length);
  assert.equal(res.fleet.omni_bridge_bound, true);
  assert.equal(res.omni_bridge.reachable, true);
  assert.equal(res.omni_bridge.transport, 'service_binding');
  assert.equal(res.omni_bridge.configured_providers_count, 11);
  assert.equal(res.persistence.pc_state_kv, true);
  assert.equal(res.persistence.mastermind_kv, true);
  assert.equal(res.persistence.d1_ops_events, true);
  assert.equal(res.telegram_broadcast.attempted, true);
  assert.equal(res.telegram_broadcast.ok, true);
  assert.equal(telegramPayloads.length, 1);
  assert.equal(telegramPayloads[0].provider, 'telegram');
  assert.ok(telegramPayloads[0].payload?.text);
  assert.ok(pcState.store.has('unified_sync:latest'));
  assert.ok(mastermind.store.has('cross_domain:state'));
  assert.equal(d1Events.length, 1);

  const summary = formatUnifiedSyncSummary(res);
  assert.match(summary, /auru\.space \+ auru\.dev/);
  assert.match(summary, /Omni-Bridge ONLINE/);
  assert.match(summary, /sync:/);

  const reread = await collectUnifiedSyncState(env, { host: 'auru.space' });
  assert.equal(reread.previous_sync.sync_id, res.sync_id);
});

test('unified_sync is wired into tools, schemas, FAST_TOOLS, directChatTool and all 46 agents', () => {
  assert.ok(TOOL_SCHEMAS.unified_sync);
  assert.ok(TOOL_HELP.unified_sync);
  assert.ok(FAST_TOOLS.has('unified_sync'));
  assert.ok(AGENTS.every(a => a.tools.includes('unified_sync')));

  assert.deepEqual(directChatTool('zosynchronizuj všetko', ['unified_sync']), {
    name: 'unified_sync',
    arguments: { action: 'sync' }
  });
  assert.deepEqual(directChatTool('synchronizuj agentov', ['unified_sync']), {
    name: 'unified_sync',
    arguments: { action: 'sync' }
  });
  assert.deepEqual(directChatTool('stav synchronizácie', ['unified_sync']), {
    name: 'unified_sync',
    arguments: { action: 'status' }
  });
});
