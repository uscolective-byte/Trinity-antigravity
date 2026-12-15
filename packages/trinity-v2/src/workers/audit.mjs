/**
 * Worker: trinity-audit
 * Cluster: ai-governance-ops
 * Responsibility: Immutable SHA-256 hash-chained audit ledger with automatic secret redaction.
 * Any post-hoc modification of any entry breaks chain verification.
 */

import { canonicalizeJson, sha256Hex } from '../lib/service-client.mjs';
import { createWorker, WorkerDomainError } from '../lib/worker-runtime.mjs';

const GENESIS_HASH = '0'.repeat(64);
const SECRET_VALUE_RE = /\b(Bearer\s+[A-Za-z0-9._~+/-]+=*|sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{20,})\b/g;
const SENSITIVE_KEY_RE = /(token|secret|password|passwd|api[_-]?key|private[_-]?key|authorization|cookie|dpapi)/i;

export function redactSensitiveData(value, depth = 0) {
  if (depth > 8) return '[TRUNCATED]';
  if (typeof value === 'string') {
    return value.replace(SECRET_VALUE_RE, '[REDACTED]');
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : redactSensitiveData(v, depth + 1);
  }
  return out;
}

export function createInMemoryAuditStore() {
  const entries = [];
  return {
    async list() {
      return entries.map((e) => structuredClone(e));
    },
    async last() {
      return entries.length > 0 ? structuredClone(entries[entries.length - 1]) : null;
    },
    async push(entry) {
      entries.push(structuredClone(entry));
    },
    /** Exposed only for tamper-detection tests in local fixtures. */
    _unsafeRawEntries: entries,
  };
}

async function computeEntryHash(entryWithoutHash) {
  return sha256Hex(canonicalizeJson(entryWithoutHash));
}

export function createAuditWorker(defaultStore = createInMemoryAuditStore()) {
  function resolveStore(env) {
    return env?.AUDIT_STORE ?? defaultStore;
  }

  return createWorker({
    name: 'trinity-audit',
    cluster: 'ai-governance-ops',
    version: '1.0.0',
    checkHealth(env) {
      const store = resolveStore(env);
      return Boolean(store && typeof store.list === 'function' && typeof store.push === 'function');
    },
    actions: {
      append: {
        requiredScopes: ['audit:write'],
        mutating: true,
        async handler({ input, ctx, env }) {
          if (typeof input.event !== 'string' || !input.event.trim()) {
            throw new WorkerDomainError('INVALID_EVENT', 'Audit entry requires a non-empty event name.', 400);
          }
          const store = resolveStore(env);
          const previous = await store.last();
          const seq = previous ? previous.seq + 1 : 1;
          const prevHash = previous ? previous.entryHash : GENESIS_HASH;
          const timestamp = new Date(typeof env?.__NOW_MS === 'number' ? env.__NOW_MS : Date.now()).toISOString();

          const coreEntry = {
            seq,
            prevHash,
            timestamp,
            traceId: ctx.traceId,
            actor: ctx.callerId,
            role: ctx.role,
            event: input.event.trim(),
            outcome: typeof input.outcome === 'string' ? input.outcome : 'recorded',
            receiptId: input.receiptId ? String(input.receiptId) : null,
            metadata: redactSensitiveData(input.metadata ?? {}),
          };
          const entryHash = await computeEntryHash(coreEntry);
          const fullEntry = { ...coreEntry, entryHash };
          await store.push(fullEntry);
          return fullEntry;
        },
      },

      query: {
        requiredScopes: ['audit:read'],
        mutating: false,
        async handler({ input, env }) {
          const store = resolveStore(env);
          let entries = await store.list();
          if (typeof input.traceId === 'string' && input.traceId.trim()) {
            entries = entries.filter((e) => e.traceId === input.traceId.trim());
          }
          if (typeof input.actor === 'string' && input.actor.trim()) {
            entries = entries.filter((e) => e.actor === input.actor.trim());
          }
          const limit = Math.min(Math.max(Number(input.limit) || 50, 1), 200);
          return {
            count: entries.length,
            entries: entries.slice(-limit),
          };
        },
      },

      verify_chain: {
        requiredScopes: ['audit:read'],
        mutating: false,
        async handler({ env }) {
          const store = resolveStore(env);
          const entries = await store.list();
          let expectedPrev = GENESIS_HASH;
          for (let i = 0; i < entries.length; i += 1) {
            const entry = entries[i];
            if (entry.seq !== i + 1 || entry.prevHash !== expectedPrev) {
              return { valid: false, checked: i + 1, tamperedAtSeq: entry.seq ?? i + 1, reason: 'LINK_MISMATCH' };
            }
            const { entryHash, ...core } = entry;
            const recomputed = await computeEntryHash(core);
            if (recomputed !== entryHash) {
              return { valid: false, checked: i + 1, tamperedAtSeq: entry.seq, reason: 'HASH_MISMATCH' };
            }
            expectedPrev = entryHash;
          }
          return {
            valid: true,
            checked: entries.length,
            headHash: expectedPrev,
          };
        },
      },
    },
  });
}

export default createAuditWorker();
