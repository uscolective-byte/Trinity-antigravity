/**
 * @module TRINITY_OMNI_CORE
 * @subsystem UNIFIED_SYNC_HUB
 * @author Basterix (Root Architect)
 * @description Single synchronized state & communication bus unifying auru.space, auru.dev,
 * 46 canonical Trinity agents, 42 Cloudflare service workers, trinity-omni-bridge (17 providers),
 * Telegram, PC Bridge, and shared KV/D1 state under Truth Policy 2.1.
 */
import { AGENTS } from './registry.js';
import { getPCBridgeStatus } from './system-actions.js';

export const CANONICAL_DOMAINS = Object.freeze(['auru.space', 'auru.dev']);

export const FLEET_SERVICE_BINDINGS = Object.freeze([
  'HUSTLE_SERVICE', 'TRINITY_BROWSER', 'KNOWLEDGE_SERVICE', 'PC_BRIDGE_V2', 'PC_BRIDGE_SERVICE',
  'OMNI_BRIDGE_SERVICE', 'CORE', 'BUILDER', 'DISPATCHER', 'CONNECTORS', 'GUARDIAN', 'MEMORY',
  'SENTINEL', 'SKILLS', 'admin', 'admino', 'Trinity',
  'AURA_ANALYZER', 'AURA_ARCHITECT', 'AURA_CODEGEN', 'AURA_DEPLOYER', 'AURA_EVOLVER',
  'AURA_MEMORY', 'AURA_OPTIMIZER', 'AURA_PLANNER', 'AURA_SENTINEL', 'AURA_TESTER',
  'CHAT_INFERENCE_SERVICE', 'CAPACITY_SERVICE', 'INTEGRATIONS_SERVICE', 'AUDIT_SERVICE',
  'JERICHO_SERVICE', 'RESEARCHER_SERVICE', 'GEMINI_BRIDGE_SERVICE', 'OPS_SERVICE',
  'CHAT_MAINTAINER_SERVICE', 'DEPLOYER_SERVICE', 'SEEDER_SERVICE', 'PROFILE_SERVICE',
  'CORE_SERVICE', 'DISPATCHER_SERVICE', 'AI_INFERENCE_SERVICE'
]);

const DEFAULT_OMNI_BRIDGE_URL = 'https://trinity-omni-bridge.saboivan2008.workers.dev';

async function probeOmniBridge(env, fetchImpl = globalThis.fetch) {
  const started = Date.now();
  try {
    let response;
    let transport = 'http';
    if (env?.OMNI_BRIDGE_SERVICE && typeof env.OMNI_BRIDGE_SERVICE.fetch === 'function') {
      transport = 'service_binding';
      response = await env.OMNI_BRIDGE_SERVICE.fetch('https://trinity-omni-bridge.internal/health');
    } else if (typeof fetchImpl === 'function') {
      const base = String(env?.OMNI_BRIDGE_URL || DEFAULT_OMNI_BRIDGE_URL).replace(/\/+$/, '');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        response = await fetchImpl(`${base}/health`, { method: 'GET', signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
    } else {
      return { reachable: false, transport: 'none', error: 'FETCH_UNAVAILABLE' };
    }

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok) {
      return {
        reachable: false,
        transport,
        status: response.status,
        latency_ms: Date.now() - started,
        error: data?.error || `HTTP_${response.status}`
      };
    }

    return {
      reachable: true,
      transport,
      status: response.status,
      latency_ms: Date.now() - started,
      version: data.version || null,
      mcp_url: data.mcpUrl || null,
      telegram_connected: Boolean(data.telegramConnected),
      registered_providers_count: Number(data.registeredProvidersCount || 0),
      configured_providers_count: Number(data.configuredProvidersCount || 0),
      registered_providers: Array.isArray(data.registeredProviders) ? data.registeredProviders : [],
      configured_providers: Array.isArray(data.configuredProviders) ? data.configuredProviders : []
    };
  } catch (err) {
    return {
      reachable: false,
      transport: env?.OMNI_BRIDGE_SERVICE ? 'service_binding' : 'http',
      latency_ms: Date.now() - started,
      error: String(err?.message || 'OMNI_BRIDGE_PROBE_FAILED')
    };
  }
}

export async function collectUnifiedSyncState(env = {}, { host = 'auru.space', fetchImpl = globalThis.fetch } = {}) {
  const clusters = {};
  for (const agent of AGENTS) {
    const key = agent.cluster || 'core';
    clusters[key] = (clusters[key] || 0) + 1;
  }

  const boundServices = FLEET_SERVICE_BINDINGS.filter(
    name => Boolean(env?.[name] && typeof env[name].fetch === 'function')
  );

  const [omniBridge, pcStatus] = await Promise.all([
    probeOmniBridge(env, fetchImpl),
    getPCBridgeStatus(env).catch(() => ({ connected: false, status: 'offline' }))
  ]);

  let previousSync = null;
  if (env?.PC_STATE && typeof env.PC_STATE.get === 'function') {
    try { previousSync = JSON.parse(await env.PC_STATE.get('unified_sync:latest') || 'null'); } catch {}
  }
  if (!previousSync && env?.Mastermind && typeof env.Mastermind.get === 'function') {
    try { previousSync = JSON.parse(await env.Mastermind.get('unified_sync:latest') || 'null'); } catch {}
  }

  return {
    ok: true,
    unified_worker: 'trinity',
    environment: env?.TRINITY_ENV || env?.ENVIRONMENT || 'production',
    active_host: host,
    domains: [...CANONICAL_DOMAINS],
    shared_storage: {
      d1_bound: Boolean(env?.DB),
      pc_state_kv_bound: Boolean(env?.PC_STATE),
      mastermind_kv_bound: Boolean(env?.Mastermind),
      r2_bound: Boolean(env?.ARTIFACTS || env?.R2)
    },
    agents: {
      total: AGENTS.length,
      clusters,
      coordination_hub: 'uscolective-byte/Trinity-antigravity#74'
    },
    fleet: {
      defined_bindings: FLEET_SERVICE_BINDINGS.length,
      bound_in_runtime: boundServices.length,
      omni_bridge_bound: boundServices.includes('OMNI_BRIDGE_SERVICE')
    },
    omni_bridge: omniBridge,
    pc_bridge: pcStatus,
    previous_sync: previousSync ? {
      sync_id: previousSync.sync_id || null,
      synced_at: previousSync.synced_at || null,
      trigger: previousSync.trigger || null
    } : null,
    checked_at: new Date().toISOString()
  };
}

export async function synchronizeUnifiedEcosystem(env = {}, {
  host = 'auru.space',
  trigger = 'manual',
  note = '',
  broadcastTelegram = false,
  fetchImpl = globalThis.fetch
} = {}) {
  const snapshot = await collectUnifiedSyncState(env, { host, fetchImpl });
  const syncId = `sync:${crypto.randomUUID()}`;
  const syncedAt = new Date().toISOString();

  const kvRecord = {
    sync_id: syncId,
    synced_at: syncedAt,
    trigger,
    note: String(note || '').slice(0, 500),
    updated_from: host,
    domains: snapshot.domains,
    agents_total: snapshot.agents.total,
    fleet_bound_in_runtime: snapshot.fleet.bound_in_runtime,
    omni_bridge_reachable: snapshot.omni_bridge.reachable,
    omni_bridge_configured_providers: snapshot.omni_bridge.configured_providers_count || 0,
    pc_bridge_connected: Boolean(snapshot.pc_bridge?.connected)
  };

  const persistence = { pc_state_kv: false, mastermind_kv: false, d1_ops_events: false };
  const serialized = JSON.stringify(kvRecord);

  if (env?.PC_STATE && typeof env.PC_STATE.put === 'function') {
    try {
      await env.PC_STATE.put('unified_sync:latest', serialized, { expirationTtl: 86400 * 30 });
      await env.PC_STATE.put('cross_domain:state', JSON.stringify({
        ...kvRecord,
        updated_at: Date.now()
      }), { expirationTtl: 86400 * 30 });
      persistence.pc_state_kv = true;
    } catch {}
  }

  if (env?.Mastermind && typeof env.Mastermind.put === 'function') {
    try {
      await env.Mastermind.put('unified_sync:latest', serialized, { expirationTtl: 86400 * 30 });
      await env.Mastermind.put('cross_domain:state', JSON.stringify({
        ...kvRecord,
        updated_at: Date.now()
      }), { expirationTtl: 86400 * 30 });
      persistence.mastermind_kv = true;
    } catch {}
  }

  if (env?.DB && typeof env.DB.prepare === 'function') {
    try {
      await env.DB.prepare("INSERT INTO ops_events(action, details) VALUES('unified_sync', ?)")
        .bind(serialized)
        .run();
      persistence.d1_ops_events = true;
    } catch {}
  }

  let telegramBroadcast = { attempted: false, ok: false };
  if (broadcastTelegram && env?.OMNI_BRIDGE_SERVICE && typeof env.OMNI_BRIDGE_SERVICE.fetch === 'function') {
    telegramBroadcast.attempted = true;
    try {
      const msg = `Trinity Unified Sync (${syncId})\nDomény: auru.space + auru.dev\nAgenti: ${snapshot.agents.total}\nOmni-Bridge: ${snapshot.omni_bridge.configured_providers_count}/${snapshot.omni_bridge.registered_providers_count} providerov\nPC Bridge: ${snapshot.pc_bridge?.connected ? 'online' : 'offline'}`;
      const res = await env.OMNI_BRIDGE_SERVICE.fetch('https://trinity-omni-bridge.internal/invoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'telegram', action: 'send', payload: { text: msg } })
      });
      const data = await res.json().catch(() => null);
      telegramBroadcast = { attempted: true, ok: Boolean(res.ok && data?.ok), status: res.status };
    } catch (err) {
      telegramBroadcast = { attempted: true, ok: false, error: String(err?.message || 'TELEGRAM_SYNC_FAILED') };
    }
  }

  return {
    ...snapshot,
    sync_id: syncId,
    synced_at: syncedAt,
    synchronized: true,
    persistence,
    telegram_broadcast: telegramBroadcast,
    _evidence: {
      effect: (persistence.pc_state_kv || persistence.mastermind_kv || persistence.d1_ops_events) ? 'mutation' : 'read',
      receipt_id: syncId
    }
  };
}

export function formatUnifiedSyncSummary(report) {
  const domains = (report.domains || CANONICAL_DOMAINS).join(' + ');
  const agentsTotal = report.agents?.total ?? 0;
  const clusterCount = Object.keys(report.agents?.clusters || {}).length;
  const omni = report.omni_bridge || {};
  const omniLine = omni.reachable
    ? `Omni-Bridge ONLINE (${omni.configured_providers_count}/${omni.registered_providers_count} providerov, Telegram: ${omni.telegram_connected ? 'pripojený' : 'nepripojený'})`
    : `Omni-Bridge nedostupný (${omni.error || 'neoverené'})`;
  const pcLine = report.pc_bridge?.connected ? 'PC Bridge ONLINE' : 'PC Bridge offline (lokálny klient na PC nebeží)';
  const persisted = Object.entries(report.persistence || {})
    .filter(([, ok]) => ok)
    .map(([k]) => k)
    .join(', ') || 'žiadne KV/D1 úložisko v tomto behu';
  return `Synchronizácia dokončená (${report.sync_id || 'status'}):\n` +
    `- Jednotné domény: ${domains} → Worker \`${report.unified_worker || 'trinity'}\` (${report.environment || 'production'})\n` +
    `- Agenti: ${agentsTotal} kanonických agentov v ${clusterCount} klastroch (naviazaných service workerov: ${report.fleet?.bound_in_runtime ?? 0}/${report.fleet?.defined_bindings ?? 0})\n` +
    `- Komunikačný hub: ${omniLine}\n` +
    `- PC Bridge: ${pcLine}\n` +
    `- Uložený zdieľaný stav: ${persisted}`;
}
