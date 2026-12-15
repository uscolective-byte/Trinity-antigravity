/**
 * Worker: trinity-bridge
 * Cluster: identity-tools-bridges
 * Responsibility: Clean PC Bridge Worker aligned with local pc-daemon.ts.
 * - Verifies HMAC-SHA256 signed heartbeats (X-Timestamp, X-Nonce, X-Signature) with 60s window + anti-replay nonces.
 * - Strictly separates fresh heartbeat (connectivity) from task execution (locked by default via BRIDGE_EXECUTION_ENABLED).
 * - Offline PC Bridge returns explicit status without ever affecting cloud tools.
 */

import { hmacSha256Hex, timingSafeEqualHex } from '../lib/service-client.mjs';
import { createWorker, WorkerDomainError } from '../lib/worker-runtime.mjs';

const HEARTBEAT_TTL_MS = 60_000;
const TIMESTAMP_WINDOW_SEC = 60;

export function createInMemoryBridgeStore() {
  const devices = new Map();
  const seenNonces = new Map();
  return {
    async hasNonce(nonce, nowMs) {
      for (const [k, exp] of seenNonces.entries()) {
        if (exp <= nowMs) seenNonces.delete(k);
      }
      return seenNonces.has(nonce);
    },
    async rememberNonce(nonce, expiresAtMs) {
      seenNonces.set(nonce, expiresAtMs);
    },
    async putDevice(deviceId, state) {
      devices.set(deviceId, structuredClone(state));
    },
    async getDevice(deviceId) {
      const s = devices.get(deviceId);
      return s ? structuredClone(s) : null;
    },
    async listDevices() {
      return [...devices.values()].map((s) => structuredClone(s));
    },
  };
}

export function createBridgeWorker(defaultStore = createInMemoryBridgeStore()) {
  function resolveStore(env) {
    return env?.BRIDGE_STORE ?? defaultStore;
  }
  function now(env) {
    return typeof env?.__NOW_MS === 'number' ? env.__NOW_MS : Date.now();
  }

  return createWorker({
    name: 'trinity-bridge',
    cluster: 'identity-tools-bridges',
    version: '1.0.0',
    checkHealth(env) {
      return Boolean(resolveStore(env) && typeof env?.BRIDGE_HMAC_SECRET === 'string' && env.BRIDGE_HMAC_SECRET.length >= 16);
    },
    actions: {
      record_heartbeat: {
        requiredScopes: ['pc:health:read'],
        mutating: true,
        async handler({ input, env }) {
          const secret = env?.BRIDGE_HMAC_SECRET;
          if (typeof secret !== 'string' || secret.length < 16) {
            throw new WorkerDomainError('BRIDGE_SECRET_MISSING', 'BRIDGE_HMAC_SECRET is not configured.', 503);
          }
          const timestamp = String(input.timestamp ?? '');
          const nonce = String(input.nonce ?? '');
          const signature = String(input.signature ?? '');
          const rawBody = typeof input.rawBody === 'string' ? input.rawBody : '';

          if (!timestamp || !nonce || !signature || !rawBody) {
            throw new WorkerDomainError('MISSING_HMAC_FIELDS', 'Missing HMAC signature fields for heartbeat.', 401);
          }

          const nowMs = now(env);
          const tsSec = Number(timestamp);
          const nowSec = Math.floor(nowMs / 1000);
          if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > TIMESTAMP_WINDOW_SEC) {
            throw new WorkerDomainError('HEARTBEAT_TIMESTAMP_OUT_OF_WINDOW', 'Heartbeat timestamp is outside the 60s window.', 401);
          }

          const store = resolveStore(env);
          if (await store.hasNonce(nonce, nowMs)) {
            throw new WorkerDomainError('REPLAY_NONCE_DETECTED', 'Duplicate nonce rejected (replay protection).', 401);
          }

          const expected = await hmacSha256Hex(secret, `${timestamp}.${nonce}.${rawBody}`);
          if (!timingSafeEqualHex(expected, signature)) {
            throw new WorkerDomainError('INVALID_HMAC_SIGNATURE', 'Heartbeat HMAC-SHA256 signature mismatch.', 401);
          }

          let payload;
          try {
            payload = JSON.parse(rawBody);
          } catch {
            throw new WorkerDomainError('INVALID_HEARTBEAT_JSON', 'Invalid heartbeat JSON payload.', 400);
          }

          const deviceId = typeof payload?.deviceId === 'string' && payload.deviceId.trim()
            ? payload.deviceId.trim()
            : '';
          if (!deviceId) {
            throw new WorkerDomainError('MISSING_DEVICE_ID', 'Heartbeat payload requires a deviceId.', 400);
          }

          await store.rememberNonce(nonce, nowMs + (TIMESTAMP_WINDOW_SEC + 5) * 1000);
          const state = {
            deviceId,
            version: typeof payload.version === 'string' ? payload.version : 'unknown',
            platform: typeof payload.platform === 'string' ? payload.platform : 'unknown',
            declaredTools: Array.isArray(payload.tools) ? payload.tools.map(String) : [],
            observedAtMs: nowMs,
            observedAt: new Date(nowMs).toISOString(),
            heartbeatVerified: true,
          };
          await store.putDevice(deviceId, state);
          return {
            acknowledged: true,
            deviceId,
            observedAt: state.observedAt,
            executionAvailable: env?.BRIDGE_EXECUTION_ENABLED === 'true',
          };
        },
      },

      get_status: {
        requiredScopes: ['pc:health:read'],
        mutating: false,
        async handler({ input, env }) {
          const store = resolveStore(env);
          const nowMs = now(env);
          const executionAvailable = env?.BRIDGE_EXECUTION_ENABLED === 'true';
          const requestedId = typeof input?.args?.deviceId === 'string'
            ? input.args.deviceId.trim()
            : (typeof input?.deviceId === 'string' ? input.deviceId.trim() : '');

          const target = requestedId
            ? await store.getDevice(requestedId)
            : (await store.listDevices()).sort((a, b) => b.observedAtMs - a.observedAtMs)[0] ?? null;

          if (!target) {
            return {
              online: false,
              heartbeatFresh: false,
              executionAvailable: false,
              reason: 'NO_SIGNED_HEARTBEAT',
              cloudToolsAffected: false,
            };
          }

          const ageMs = nowMs - target.observedAtMs;
          const fresh = ageMs >= -5_000 && ageMs <= HEARTBEAT_TTL_MS;
          return {
            online: fresh,
            heartbeatFresh: fresh,
            ageSec: Math.max(0, Math.floor(ageMs / 1000)),
            deviceId: target.deviceId,
            platform: target.platform,
            declaredTools: target.declaredTools,
            observedAt: target.observedAt,
            executionAvailable: fresh && executionAvailable,
            cloudToolsAffected: false,
          };
        },
      },

      execute_pc_tool: {
        requiredScopes: ['pc:fs:read'],
        mutating: true,
        async handler({ input, env }) {
          if (env?.BRIDGE_EXECUTION_ENABLED !== 'true') {
            throw new WorkerDomainError(
              'BRIDGE_EXECUTION_LOCKED',
              'Remote PC command execution is locked by default (read-only status mode).',
              403,
            );
          }
          const store = resolveStore(env);
          const nowMs = now(env);
          const deviceId = String(input?.args?.deviceId || '').trim();
          const device = deviceId ? await store.getDevice(deviceId) : null;
          if (!device || (nowMs - device.observedAtMs) > HEARTBEAT_TTL_MS) {
            throw new WorkerDomainError('PC_BRIDGE_OFFLINE', 'PC daemon has no fresh signed heartbeat.', 503);
          }
          const toolId = String(input.toolId || '');
          const isMutating = toolId === 'pc.fs_write' || toolId === 'pc.shell_exec';
          if (isMutating && (!input.approvalId || !input.argsHash)) {
            throw new WorkerDomainError('PC_APPROVAL_REQUIRED', 'Mutating PC tool requires approvalId and argsHash.', 403);
          }
          if (typeof env?.DAEMON_TRANSPORT?.execute !== 'function') {
            throw new WorkerDomainError('DAEMON_TRANSPORT_UNAVAILABLE', 'Tunnel transport to local pc-daemon is not configured.', 503);
          }
          return await env.DAEMON_TRANSPORT.execute({
            deviceId,
            toolId,
            args: input.args ?? {},
            approvalId: input.approvalId ?? null,
            argsHash: input.argsHash ?? null,
          });
        },
      },
    },
  });
}

export default createBridgeWorker();
