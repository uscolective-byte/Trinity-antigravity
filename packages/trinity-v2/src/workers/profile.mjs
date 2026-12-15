/**
 * Worker: trinity-profile
 * Cluster: identity-tools-bridges
 * Responsibility: Verified user roles (owner vs member), signed session tokens,
 * and one-time owner approval state machine (propose -> approve/reject -> consume)
 * cryptographically bound to toolId + SHA-256 argsHash.
 */

import { computeArgsHash, hmacSha256Hex, timingSafeEqualHex } from '../lib/service-client.mjs';
import { createWorker, WorkerDomainError } from '../lib/worker-runtime.mjs';

const DEFAULT_APPROVAL_TTL_MS = 10 * 60_000; // 10 minutes
const DEFAULT_SESSION_TTL_MS = 60 * 60_000; // 1 hour

const ROLE_SCOPES = Object.freeze({
  owner: Object.freeze([
    'system:read', 'audit:read', 'audit:write', 'truth:verify',
    'approval:propose', 'owner:approve',
    'knowledge:read', 'knowledge:write', 'memory:read', 'skills:read',
    'web:read', 'research:read', 'github:read', 'github:write',
    'cloudflare:read', 'comms:send', 'media:write',
    'pc:health:read', 'pc:fs:read', 'pc:fs:write', 'pc:exec:approved',
    'aura:invoke', 'hustle:read', 'hustle:draft', 'hustle:send', 'treasury:read',
    'tools:invoke',
  ]),
  member: Object.freeze([
    'system:read', 'truth:verify', 'knowledge:read', 'memory:read',
    'skills:read', 'web:read', 'research:read', 'tools:invoke',
  ]),
});

export function createInMemoryProfileStore({
  users = [
    { userId: 'owner-basterix', displayName: 'Basterix', role: 'owner', active: true },
  ],
} = {}) {
  const userMap = new Map(users.map((u) => [u.userId, { ...u }]));
  const approvals = new Map();
  return {
    async getUser(userId) {
      const u = userMap.get(userId);
      return u ? { ...u } : null;
    },
    async putApproval(record) {
      approvals.set(record.approvalId, structuredClone(record));
    },
    async getApproval(approvalId) {
      const rec = approvals.get(approvalId);
      return rec ? structuredClone(rec) : null;
    },
  };
}

export function createProfileWorker(defaultStore = createInMemoryProfileStore()) {
  function resolveStore(env) {
    return env?.PROFILE_STORE ?? defaultStore;
  }
  function now(env) {
    return typeof env?.__NOW_MS === 'number' ? env.__NOW_MS : Date.now();
  }

  return createWorker({
    name: 'trinity-profile',
    cluster: 'identity-tools-bridges',
    version: '1.0.0',
    checkHealth(env) {
      return Boolean(resolveStore(env) && typeof env?.SESSION_SIGNING_SECRET === 'string' && env.SESSION_SIGNING_SECRET.length >= 16);
    },
    actions: {
      issue_session: {
        requiredScopes: ['system:read'],
        mutating: false,
        async handler({ input, env }) {
          if (typeof env?.SESSION_SIGNING_SECRET !== 'string' || env.SESSION_SIGNING_SECRET.length < 16) {
            throw new WorkerDomainError('SESSION_SECRET_MISSING', 'Session signing secret is not configured.', 503);
          }
          const user = await resolveStore(env).getUser(String(input.userId || ''));
          if (!user || !user.active) {
            throw new WorkerDomainError('UNKNOWN_OR_INACTIVE_USER', 'Unknown or inactive user.', 401);
          }
          const issuedAt = now(env);
          const expiresAt = issuedAt + DEFAULT_SESSION_TTL_MS;
          const payload = `${user.userId}.${user.role}.${expiresAt}`;
          const sig = await hmacSha256Hex(env.SESSION_SIGNING_SECRET, payload);
          return {
            token: `${payload}.${sig}`,
            userId: user.userId,
            role: user.role,
            scopes: [...(ROLE_SCOPES[user.role] ?? [])],
            expiresAt: new Date(expiresAt).toISOString(),
          };
        },
      },

      verify_session: {
        requiredScopes: ['system:read'],
        mutating: false,
        async handler({ input, env }) {
          if (typeof env?.SESSION_SIGNING_SECRET !== 'string' || env.SESSION_SIGNING_SECRET.length < 16) {
            throw new WorkerDomainError('SESSION_SECRET_MISSING', 'Session signing secret is not configured.', 503);
          }
          const token = String(input.token || '');
          const parts = token.split('.');
          if (parts.length !== 4) {
            throw new WorkerDomainError('INVALID_SESSION_TOKEN', 'Invalid session token format.', 401);
          }
          const [userId, role, expRaw, sig] = parts;
          const expected = await hmacSha256Hex(env.SESSION_SIGNING_SECRET, `${userId}.${role}.${expRaw}`);
          if (!timingSafeEqualHex(expected, sig)) {
            throw new WorkerDomainError('INVALID_SESSION_SIGNATURE', 'Session token signature mismatch.', 401);
          }
          const expMs = Number(expRaw);
          if (!Number.isFinite(expMs) || expMs <= now(env)) {
            throw new WorkerDomainError('SESSION_EXPIRED', 'Session token has expired.', 401);
          }
          const user = await resolveStore(env).getUser(userId);
          if (!user || !user.active || user.role !== role) {
            throw new WorkerDomainError('SESSION_REVOKED', 'User account or role is no longer valid.', 401);
          }
          return {
            valid: true,
            userId: user.userId,
            displayName: user.displayName,
            role: user.role,
            scopes: [...(ROLE_SCOPES[user.role] ?? [])],
          };
        },
      },

      propose_approval: {
        requiredScopes: ['approval:propose'],
        mutating: true,
        async handler({ input, ctx, env }) {
          const toolId = String(input.toolId || '').trim();
          if (!toolId) {
            throw new WorkerDomainError('INVALID_TOOL_ID', 'Approval proposal requires a valid toolId.', 400);
          }
          const args = input.args && typeof input.args === 'object' ? input.args : {};
          const argsHash = await computeArgsHash(args);
          const createdAtMs = now(env);
          const expiresAtMs = createdAtMs + DEFAULT_APPROVAL_TTL_MS;
          const record = {
            approvalId: `apr_${crypto.randomUUID()}`,
            toolId,
            argsHash,
            reason: typeof input.reason === 'string' ? input.reason.slice(0, 300) : '',
            requestedBy: ctx.callerId,
            status: 'pending',
            approvedBy: null,
            createdAt: new Date(createdAtMs).toISOString(),
            expiresAtMs,
            expiresAt: new Date(expiresAtMs).toISOString(),
            consumedAt: null,
          };
          await resolveStore(env).putApproval(record);
          return record;
        },
      },

      approve_proposal: {
        ownerOnly: true,
        requiredScopes: ['owner:approve'],
        mutating: true,
        async handler({ input, ctx, env }) {
          const store = resolveStore(env);
          const record = await store.getApproval(String(input.approvalId || ''));
          if (!record) {
            throw new WorkerDomainError('APPROVAL_NOT_FOUND', 'Approval proposal does not exist.', 404);
          }
          if (record.status !== 'pending') {
            throw new WorkerDomainError('APPROVAL_NOT_PENDING', `Approval proposal is already in status '${record.status}'.`, 409);
          }
          if (record.expiresAtMs <= now(env)) {
            record.status = 'expired';
            await store.putApproval(record);
            throw new WorkerDomainError('APPROVAL_EXPIRED', 'Approval proposal has expired.', 410);
          }
          record.status = 'approved';
          record.approvedBy = ctx.callerId;
          record.approvedAt = new Date(now(env)).toISOString();
          await store.putApproval(record);
          return record;
        },
      },

      reject_proposal: {
        ownerOnly: true,
        requiredScopes: ['owner:approve'],
        mutating: true,
        async handler({ input, ctx, env }) {
          const store = resolveStore(env);
          const record = await store.getApproval(String(input.approvalId || ''));
          if (!record) {
            throw new WorkerDomainError('APPROVAL_NOT_FOUND', 'Approval proposal does not exist.', 404);
          }
          if (record.status !== 'pending') {
            throw new WorkerDomainError('APPROVAL_NOT_PENDING', `Approval proposal is already in status '${record.status}'.`, 409);
          }
          record.status = 'rejected';
          record.rejectedBy = ctx.callerId;
          record.rejectedAt = new Date(now(env)).toISOString();
          await store.putApproval(record);
          return record;
        },
      },

      consume_approval: {
        requiredScopes: ['tools:invoke'],
        mutating: true,
        async handler({ input, env }) {
          const store = resolveStore(env);
          const record = await store.getApproval(String(input.approvalId || ''));
          if (!record) {
            throw new WorkerDomainError('APPROVAL_NOT_FOUND', 'Approval ticket does not exist.', 404);
          }
          if (record.status === 'consumed') {
            throw new WorkerDomainError('APPROVAL_ALREADY_CONSUMED', 'This approval ticket has already been consumed.', 409);
          }
          if (record.status !== 'approved') {
            throw new WorkerDomainError('APPROVAL_NOT_APPROVED', `Approval ticket is not approved (status: ${record.status}).`, 403);
          }
          if (record.expiresAtMs <= now(env)) {
            record.status = 'expired';
            await store.putApproval(record);
            throw new WorkerDomainError('APPROVAL_EXPIRED', 'Approval ticket has expired.', 410);
          }
          const toolId = String(input.toolId || '');
          if (record.toolId !== toolId) {
            throw new WorkerDomainError('APPROVAL_TOOL_MISMATCH', 'Approval ticket belongs to a different tool.', 403);
          }
          const incomingHash = typeof input.argsHash === 'string' && input.argsHash
            ? input.argsHash
            : await computeArgsHash(input.args ?? {});
          if (!timingSafeEqualHex(record.argsHash, incomingHash)) {
            throw new WorkerDomainError('APPROVAL_ARGS_MISMATCH', 'Tool arguments changed after owner approval.', 403);
          }
          record.status = 'consumed';
          record.consumedAt = new Date(now(env)).toISOString();
          await store.putApproval(record);
          return {
            consumed: true,
            approvalId: record.approvalId,
            toolId: record.toolId,
            argsHash: record.argsHash,
            approvedBy: record.approvedBy,
            consumedAt: record.consumedAt,
          };
        },
      },
    },
  });
}

export default createProfileWorker();
