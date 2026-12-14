/**
 * Standard secure Worker runtime shared across rebuilt Trinity Workers.
 * Enforces:
 * - GET /internal/health (204 healthy, 503 degraded)
 * - GET /internal/manifest (metadata only, zero secrets)
 * - POST /internal/execute (strict JSON, size cap, HMAC-verified context, scope & role checks)
 * - Fail-closed error handling with zero stack-trace leakage
 */

import { DEFAULT_MAX_HOP_DEPTH, verifyInternalContext } from './rebuild-service-client.mjs';

const DEFAULT_MAX_BODY_BYTES = 65_536;

export function jsonEnvelope(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function readStrictJson(request, maxBytes) {
  const lengthHeader = request.headers.get('content-length');
  if (lengthHeader !== null && (!/^\d+$/.test(lengthHeader) || Number(lengthHeader) > maxBytes)) {
    return { error: 'BODY_TOO_LARGE', status: 413 };
  }
  if (!request.body) {
    return { error: 'EMPTY_BODY', status: 400 };
  }
  const reader = request.body.getReader();
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        reader.cancel().catch(() => {});
        return { error: 'BODY_TOO_LARGE', status: 413 };
      }
      raw += utf8.decode(value, { stream: true });
    }
    const parsed = JSON.parse(raw + utf8.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: 'INVALID_JSON_OBJECT', status: 400 };
    }
    return { data: parsed };
  } catch {
    reader.cancel().catch(() => {});
    return { error: 'INVALID_JSON', status: 400 };
  } finally {
    reader.releaseLock();
  }
}

function hasRequiredScopes(callerScopes, requiredScopes) {
  if (!requiredScopes || requiredScopes.length === 0) return true;
  const held = new Set(callerScopes);
  return requiredScopes.every((req) => held.has(req) || held.has('*'));
}

export class WorkerDomainError extends Error {
  constructor(code, message, status = 400, details = undefined) {
    super(message);
    this.name = 'WorkerDomainError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function createWorker({
  name,
  cluster,
  version = '1.0.0',
  maxBodyBytes = DEFAULT_MAX_BODY_BYTES,
  maxHopDepth = DEFAULT_MAX_HOP_DEPTH,
  checkHealth = null,
  actions = {},
  routes = null,
}) {
  if (!name || !cluster) {
    throw new Error('createWorker requires name and cluster.');
  }

  return {
    meta: Object.freeze({ name, cluster, version, actions: Object.keys(actions) }),

    async fetch(request, env, execCtx) {
      const url = new URL(request.url);

      if (url.pathname === '/internal/health') {
        if (request.method !== 'GET') {
          return new Response(null, { status: 405, headers: { allow: 'GET' } });
        }
        if (typeof checkHealth === 'function') {
          try {
            const healthy = await checkHealth(env);
            if (!healthy) {
              return jsonEnvelope({ ok: false, code: 'UNHEALTHY', worker: name }, 503);
            }
          } catch {
            return jsonEnvelope({ ok: false, code: 'UNHEALTHY', worker: name }, 503);
          }
        }
        return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
      }

      if (url.pathname === '/internal/manifest') {
        if (request.method !== 'GET') {
          return new Response(null, { status: 405, headers: { allow: 'GET' } });
        }
        return jsonEnvelope({
          ok: true,
          worker: name,
          cluster,
          version,
          actions: Object.entries(actions).map(([actionName, def]) => ({
            action: actionName,
            ownerOnly: Boolean(def.ownerOnly),
            requiredScopes: def.requiredScopes ?? [],
            mutating: Boolean(def.mutating),
          })),
        });
      }

      if (typeof routes === 'function') {
        const custom = await routes(request, env, execCtx);
        if (custom) return custom;
      }

      if (url.pathname !== '/internal/execute') {
        return jsonEnvelope({ ok: false, code: 'NOT_FOUND', message: 'Unknown internal route.' }, 404);
      }

      if (request.method !== 'POST') {
        return new Response(null, { status: 405, headers: { allow: 'POST' } });
      }

      const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if (contentType !== 'application/json') {
        return jsonEnvelope({
          ok: false,
          code: 'UNSUPPORTED_CONTENT_TYPE',
          message: 'Content-Type application/json is required.',
        }, 415);
      }

      const auth = await verifyInternalContext(request.headers, env?.INTERNAL_SIGNING_SECRET, {
        maxHopDepth,
        nowMs: typeof env?.__NOW_MS === 'number' ? env.__NOW_MS : Date.now(),
      });
      if (!auth.valid) {
        return jsonEnvelope({
          ok: false,
          code: auth.code,
          message: 'Internal caller context could not be verified.',
          traceId: request.headers.get('x-trace-id') || null,
        }, auth.status);
      }

      const bodyResult = await readStrictJson(request, maxBodyBytes);
      if (bodyResult.error) {
        return jsonEnvelope({
          ok: false,
          code: bodyResult.error,
          message: 'Invalid JSON request payload.',
          traceId: auth.context.traceId,
        }, bodyResult.status);
      }

      const { action, input } = bodyResult.data;
      if (typeof action !== 'string' || !Object.hasOwn(actions, action)) {
        return jsonEnvelope({
          ok: false,
          code: 'UNKNOWN_ACTION',
          message: 'Unknown action for this Worker.',
          traceId: auth.context.traceId,
        }, 400);
      }

      const def = actions[action];
      if (def.ownerOnly && auth.context.role !== 'owner') {
        return jsonEnvelope({
          ok: false,
          code: 'OWNER_ONLY',
          message: 'This action requires an authenticated owner.',
          traceId: auth.context.traceId,
        }, 403);
      }

      if (!hasRequiredScopes(auth.context.scopes, def.requiredScopes)) {
        return jsonEnvelope({
          ok: false,
          code: 'FORBIDDEN_SCOPE',
          message: 'Caller lacks the required scopes.',
          traceId: auth.context.traceId,
        }, 403);
      }

      try {
        const data = await def.handler({
          input: input && typeof input === 'object' && !Array.isArray(input) ? input : {},
          ctx: auth.context,
          env,
          execCtx,
        });
        return jsonEnvelope({
          ok: true,
          worker: name,
          action,
          data,
          traceId: auth.context.traceId,
        }, 200);
      } catch (err) {
        if (err instanceof WorkerDomainError) {
          return jsonEnvelope({
            ok: false,
            code: err.code,
            message: err.message,
            ...(err.details !== undefined ? { data: err.details } : {}),
            traceId: auth.context.traceId,
          }, err.status);
        }
        return jsonEnvelope({
          ok: false,
          code: 'INTERNAL_EXECUTION_ERROR',
          message: 'Internal error while executing action.',
          traceId: auth.context.traceId,
        }, 500);
      }
    },
  };
}
