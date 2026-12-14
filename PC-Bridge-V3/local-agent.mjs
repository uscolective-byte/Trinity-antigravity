import http from 'node:http';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { authenticateAction, VERSION } from './protocol.mjs';
import { openLocalFileHandler, defaultOsOpener } from './open-local-file.mjs';

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 4096;

export function validatePublicHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048 || /[\0\r\n]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '::1' || host === '0.0.0.0' || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    if (/^(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function openLocalUrlHandler({
  url,
  deviceId = 'pc-1',
  opener = defaultOsOpener,
  auditLogger = null,
  timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
  const timestamp = new Date().toISOString();
  const emitAudit = (entry) => {
    if (typeof auditLogger === 'function') {
      try { auditLogger({ timestamp, action: 'open_url', deviceId, url: String(url ?? ''), ...entry }); } catch {}
    }
  };

  const safeUrl = validatePublicHttpsUrl(url);
  if (!safeUrl) {
    const res = {
      ok: false,
      action: 'open_url',
      deviceId,
      error: 'URL_NOT_ALLOWED',
      executionAvailable: true,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: res.error, verifiedExecution: false });
    return res;
  }

  if (typeof opener !== 'function') {
    const res = {
      ok: false,
      action: 'open_url',
      deviceId,
      url: safeUrl,
      error: 'EXECUTOR_UNAVAILABLE',
      executionAvailable: false,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: res.error, verifiedExecution: false });
    return res;
  }

  const boundedTimeout = Math.max(500, Math.min(Number(timeoutMs) || DEFAULT_TIMEOUT_MS, 30_000));
  let timer;
  try {
    const execResult = await Promise.race([
      Promise.resolve(opener(safeUrl, { timeoutMs: boundedTimeout, deviceId })),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('OPEN_TIMEOUT')), boundedTimeout);
      })
    ]);

    if (execResult && execResult.ok === false) {
      const res = {
        ok: false,
        action: 'open_url',
        deviceId,
        url: safeUrl,
        error: 'OPEN_URL_FAILED',
        detail: String(execResult.error || 'Opener returned ok:false'),
        executionAvailable: true,
        verifiedExecution: false
      };
      emitAudit({ ok: false, error: res.error, url: safeUrl, verifiedExecution: false });
      return res;
    }

    const receiptId = `open-url:${crypto.randomUUID()}`;
    const res = {
      ok: true,
      action: 'open_url',
      deviceId,
      url: safeUrl,
      executionAvailable: true,
      verifiedExecution: true,
      receiptId
    };
    emitAudit({ ok: true, url: safeUrl, receiptId, verifiedExecution: true });
    return res;
  } catch (err) {
    const code = err?.message === 'OPEN_TIMEOUT' ? 'OPEN_TIMEOUT' : 'OPEN_URL_FAILED';
    const res = {
      ok: false,
      action: 'open_url',
      deviceId,
      url: safeUrl,
      error: code,
      detail: String(err?.message || 'Failed to open URL'),
      executionAvailable: true,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: code, url: safeUrl, verifiedExecution: false });
    return res;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Creates a signed, replay-protected local action executor for PC-Bridge-V3.
 * Separate from heartbeat loop: only accepts HMAC-SHA-256 signed `open_file` and `open_url`
 * envelopes matching the configured deviceId, with single-use nonces and 30s skew window.
 */
export function createSignedActionExecutor({
  bridgeKeys,
  deviceId = 'pc-1',
  allowedRoots = [],
  fileOpener = defaultOsOpener,
  urlOpener = defaultOsOpener,
  auditLogger = null,
  timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
  const keys = (Array.isArray(bridgeKeys) ? bridgeKeys : [bridgeKeys])
    .filter(k => typeof k === 'string' && k.length >= 32);
  if (keys.length === 0) {
    throw new Error('BRIDGE_KEY_MIN_32_CHARS_REQUIRED');
  }
  const seenNonces = new Map();

  const pruneNonces = (now) => {
    for (const [k, exp] of seenNonces.entries()) {
      if (exp <= now) seenNonces.delete(k);
    }
  };

  const consumeNonce = async (dev, nonce, expiresAt) => {
    const now = Date.now();
    pruneNonces(now);
    const key = `${dev}:${nonce}`;
    if (seenNonces.has(key)) return false;
    seenNonces.set(key, expiresAt);
    return true;
  };

  return async function executeSignedAction({ envelope, signature, now = Date.now() } = {}) {
    if (!envelope || envelope.deviceId !== deviceId) {
      const res = {
        ok: false,
        action: envelope?.action || 'unknown',
        deviceId,
        error: 'AUTHENTICATION_FAILED',
        verifiedExecution: false
      };
      if (typeof auditLogger === 'function') {
        try { auditLogger({ timestamp: new Date(now).toISOString(), ok: false, error: res.error, deviceId, verifiedExecution: false }); } catch {}
      }
      return { status: 401, body: res };
    }

    let accepted = false;
    for (const key of keys) {
      const ok = await authenticateAction(key, envelope, signature, consumeNonce, now).catch(() => false);
      if (ok) {
        accepted = true;
        break;
      }
    }

    if (!accepted) {
      const res = {
        ok: false,
        action: envelope.action,
        deviceId,
        error: 'AUTHENTICATION_FAILED',
        verifiedExecution: false
      };
      if (typeof auditLogger === 'function') {
        try { auditLogger({ timestamp: new Date(now).toISOString(), ok: false, action: envelope.action, error: res.error, deviceId, verifiedExecution: false }); } catch {}
      }
      return { status: 401, body: res };
    }

    if (envelope.action === 'open_file') {
      const body = await openLocalFileHandler({
        relativePath: envelope.relativePath,
        deviceId,
        allowedRoots,
        opener: fileOpener,
        auditLogger,
        timeoutMs
      });
      return { status: body.ok ? 200 : 403, body };
    }

    if (envelope.action === 'open_url') {
      const body = await openLocalUrlHandler({
        url: envelope.url,
        deviceId,
        opener: urlOpener,
        auditLogger,
        timeoutMs
      });
      return { status: body.ok ? 200 : 403, body };
    }

    return {
      status: 400,
      body: { ok: false, action: envelope.action, deviceId, error: 'UNSUPPORTED_ACTION', verifiedExecution: false }
    };
  };
}

export function createLocalActionServer(options = {}) {
  const executor = createSignedActionExecutor(options);
  return http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/v3/action') {
      res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: false, error: 'NOT_FOUND', verifiedExecution: false }));
      return;
    }

    let size = 0;
    const chunks = [];
    let aborted = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        aborted = true;
        res.writeHead(413, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: false, error: 'PAYLOAD_TOO_LARGE', verifiedExecution: false }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', async () => {
      if (aborted) return;
      let payload;
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_JSON', verifiedExecution: false }));
        return;
      }

      const result = await executor(payload);
      res.writeHead(result.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(result.body));
    });
  });
}

async function main() {
  const bridgeKeys = [process.env.TRINITY_BRIDGE_KEY, process.env.TRINITY_BRIDGE_KEY_PREVIOUS].filter(Boolean);
  const deviceId = (process.env.TRINITY_DEVICE_ID || 'pc-1').trim();
  const allowedRoots = (process.env.TRINITY_ALLOWED_ROOTS || '')
    .split(process.platform === 'win32' ? ';' : ':')
    .map(s => s.trim())
    .filter(Boolean);
  const port = Number(process.env.TRINITY_LOCAL_ACTION_PORT || 7790);

  if (allowedRoots.length === 0) {
    throw new Error('TRINITY_ALLOWED_ROOTS_REQUIRED');
  }

  const server = createLocalActionServer({
    bridgeKeys,
    deviceId,
    allowedRoots,
    auditLogger: (entry) => console.log(JSON.stringify(entry))
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(JSON.stringify({
      event: 'LOCAL_ACTION_AGENT_LISTENING',
      version: VERSION,
      host: '127.0.0.1',
      port,
      deviceId,
      allowedRootsCount: allowedRoots.length
    }));
  });

  const stop = () => server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

const isEntrypoint = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  main().catch((err) => {
    console.error(new Date().toISOString(), 'LOCAL_AGENT_ERROR', err?.message || 'INIT_FAILED');
    process.exitCode = 1;
  });
}
