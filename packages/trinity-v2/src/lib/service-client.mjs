/**
 * Shared internal Service Binding client and cryptographic context verifier.
 * Compatible with both Cloudflare Workers (workerd) and Node.js >= 20 via Web Crypto API.
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

export const DEFAULT_MAX_HOP_DEPTH = 4;
export const DEFAULT_CONTEXT_TTL_MS = 60_000;
export const MAX_RESPONSE_BYTES = 1_048_576; // 1 MiB

export function canonicalizeJson(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalizeJson(item)).join(',') + ']';
  }
  const keys = Object.keys(value).sort();
  return '{' + keys
    .filter((k) => value[k] !== undefined)
    .map((k) => JSON.stringify(k) + ':' + canonicalizeJson(value[k]))
    .join(',') + '}';
}

function bytesToHex(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left.length !== right.length || left.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input) {
  const data = typeof input === 'string' ? encoder.encode(input) : input;
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(digest);
}

export async function computeArgsHash(args) {
  return sha256Hex(canonicalizeJson(args ?? {}));
}

export async function hmacSha256Hex(secret, message) {
  if (typeof secret !== 'string' || secret.length < 16) {
    throw new Error('INTERNAL_SIGNING_SECRET must be a string of at least 16 characters.');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToHex(sig);
}

function toBase64Url(str) {
  const bytes = encoder.encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url) {
  if (typeof b64url !== 'string' || !/^[A-Za-z0-9_-]+$/.test(b64url)) {
    throw new Error('Invalid base64url encoding');
  }
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return decoder.decode(bytes);
}

export async function signInternalContext(ctx, secret, nowMs = Date.now()) {
  const normalized = {
    traceId: String(ctx?.traceId || crypto.randomUUID()),
    callerId: String(ctx?.callerId || ''),
    role: String(ctx?.role || 'anonymous'),
    scopes: Array.isArray(ctx?.scopes) ? [...new Set(ctx.scopes.map(String))].sort() : [],
    approvalId: ctx?.approvalId ? String(ctx.approvalId) : null,
    hopDepth: Number.isInteger(ctx?.hopDepth) && ctx.hopDepth >= 0 ? ctx.hopDepth : 0,
    iat: Math.floor(nowMs),
  };
  if (!normalized.callerId) {
    throw new Error('callerId is required for internal service calls.');
  }
  const encoded = toBase64Url(canonicalizeJson(normalized));
  const signature = await hmacSha256Hex(secret, encoded);
  return {
    context: normalized,
    headers: {
      'X-Trace-Id': normalized.traceId,
      'X-Hop-Depth': String(normalized.hopDepth),
      'X-Internal-Context': encoded,
      'X-Internal-Sig': signature,
    },
  };
}

export async function verifyInternalContext(
  headers,
  secret,
  { nowMs = Date.now(), ttlMs = DEFAULT_CONTEXT_TTL_MS, maxHopDepth = DEFAULT_MAX_HOP_DEPTH } = {},
) {
  if (typeof secret !== 'string' || secret.length < 16) {
    return { valid: false, code: 'SIGNING_NOT_CONFIGURED', status: 503 };
  }
  const encoded = headers.get('x-internal-context');
  const sig = headers.get('x-internal-sig');
  if (!encoded || !sig) {
    return { valid: false, code: 'MISSING_INTERNAL_SIGNATURE', status: 401 };
  }
  const expected = await hmacSha256Hex(secret, encoded);
  if (!timingSafeEqualHex(expected, sig)) {
    return { valid: false, code: 'INVALID_INTERNAL_SIGNATURE', status: 401 };
  }
  let parsed;
  try {
    parsed = JSON.parse(fromBase64Url(encoded));
  } catch {
    return { valid: false, code: 'MALFORMED_INTERNAL_CONTEXT', status: 400 };
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.traceId || !parsed.callerId || !Array.isArray(parsed.scopes)) {
    return { valid: false, code: 'INVALID_INTERNAL_CONTEXT', status: 400 };
  }
  if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat) || Math.abs(nowMs - parsed.iat) > ttlMs) {
    return { valid: false, code: 'EXPIRED_INTERNAL_CONTEXT', status: 401 };
  }
  const hopDepth = Number(parsed.hopDepth);
  if (!Number.isInteger(hopDepth) || hopDepth < 0 || hopDepth > maxHopDepth) {
    return { valid: false, code: 'CYCLE_OR_DEPTH_EXCEEDED', status: 508 };
  }
  const headerTrace = headers.get('x-trace-id');
  if (headerTrace && headerTrace !== parsed.traceId) {
    return { valid: false, code: 'TRACE_HEADER_MISMATCH', status: 401 };
  }
  return { valid: true, context: parsed };
}

async function readBoundedText(response, maxBytes) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        reader.cancel().catch(() => {});
        throw new Error('RESPONSE_TOO_LARGE');
      }
      text += utf8.decode(value, { stream: true });
    }
    return text + utf8.decode();
  } finally {
    reader.releaseLock();
  }
}

export async function callBoundWorker(
  binding,
  path,
  payload,
  ctx,
  {
    secret,
    timeoutMs = 15_000,
    maxHopDepth = DEFAULT_MAX_HOP_DEPTH,
    nowMs = Date.now(),
  } = {},
) {
  const traceId = String(ctx?.traceId || crypto.randomUUID());
  const nextHopDepth = (Number.isInteger(ctx?.hopDepth) ? ctx.hopDepth : 0) + 1;

  if (nextHopDepth > maxHopDepth) {
    return {
      ok: false,
      code: 'CYCLE_OR_DEPTH_EXCEEDED',
      message: `Maximum internal call hop depth (${maxHopDepth}) exceeded.`,
      traceId,
    };
  }
  if (typeof binding?.fetch !== 'function') {
    return {
      ok: false,
      code: 'BINDING_UNAVAILABLE',
      message: 'Bound Worker service is not configured.',
      traceId,
    };
  }
  if (typeof secret !== 'string' || secret.length < 16) {
    return {
      ok: false,
      code: 'SIGNING_NOT_CONFIGURED',
      message: 'Internal signing secret is missing for Service Binding call.',
      traceId,
    };
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `https://internal.trinity.local${normalizedPath}`;
  const signed = await signInternalContext(
    { ...ctx, traceId, hopDepth: nextHopDepth },
    secret,
    nowMs,
  );

  const controller = new AbortController();
  let timer;
  try {
    const res = await Promise.race([
      binding.fetch(new Request(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...signed.headers,
        },
        body: JSON.stringify(payload ?? {}),
        signal: controller.signal,
      })),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('WORKER_TIMEOUT'));
        }, timeoutMs);
      }),
    ]);

    const rawText = await readBoundedText(res, MAX_RESPONSE_BYTES);
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.ok !== 'boolean') {
      return {
        ok: false,
        code: 'INVALID_WORKER_ENVELOPE',
        message: `Invalid envelope returned by bound Worker (HTTP ${res.status}).`,
        traceId,
      };
    }
    return {
      ...parsed,
      traceId: parsed.traceId || traceId,
      httpStatus: res.status,
    };
  } catch (err) {
    const isTimeout = err?.message === 'WORKER_TIMEOUT' || err?.name === 'AbortError';
    return {
      ok: false,
      code: isTimeout ? 'WORKER_TIMEOUT' : 'WORKER_CALL_FAILED',
      message: isTimeout
        ? `Bound Worker call timed out after ${timeoutMs} ms.`
        : 'Bound Worker call failed.',
      traceId,
    };
  } finally {
    clearTimeout(timer);
  }
}
