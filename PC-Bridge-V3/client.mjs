import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { sign, VERSION } from './protocol.mjs';

export function parseBridgeConfig(env = process.env) {
  const rawUrl = typeof env?.TRINITY_BRIDGE_URL === 'string' ? env.TRINITY_BRIDGE_URL.trim() : '';
  const bridgeKey = typeof env?.TRINITY_BRIDGE_KEY === 'string' ? env.TRINITY_BRIDGE_KEY : '';
  const deviceId = typeof env?.TRINITY_DEVICE_ID === 'string' ? env.TRINITY_DEVICE_ID.trim() : '';
  const cfAccessClientId = typeof env?.CLOUDFLARE_ACCESS_CLIENT_ID === 'string'
    ? env.CLOUDFLARE_ACCESS_CLIENT_ID.trim()
    : '';
  const cfAccessClientSecret = typeof env?.CLOUDFLARE_ACCESS_CLIENT_SECRET === 'string'
    ? env.CLOUDFLARE_ACCESS_CLIENT_SECRET.trim()
    : '';

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('HTTPS_BRIDGE_URL_REQUIRED');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/v3/bridge' ||
    url.search ||
    url.hash
  ) {
    throw new Error('HTTPS_BRIDGE_ENDPOINT_REQUIRED');
  }
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(deviceId)) {
    throw new Error('VALID_DEVICE_ID_REQUIRED');
  }
  if (!bridgeKey || bridgeKey.length < 32) {
    throw new Error('BRIDGE_KEY_MIN_32_CHARS_REQUIRED');
  }
  if (Boolean(cfAccessClientId) !== Boolean(cfAccessClientSecret)) {
    throw new Error('CLOUDFLARE_ACCESS_PAIR_REQUIRED');
  }

  return {
    url: url.toString(),
    bridgeKey,
    deviceId,
    cfAccessClientId: cfAccessClientId || null,
    cfAccessClientSecret: cfAccessClientSecret || null
  };
}

export async function sendHeartbeat(config, { fetchImpl = globalThis.fetch, signal } = {}) {
  const envelope = {
    version: VERSION,
    action: 'heartbeat',
    deviceId: config.deviceId,
    nonce: randomBytes(16).toString('hex'),
    timestamp: Date.now()
  };
  const signature = await sign(config.bridgeKey, envelope);
  const headers = { 'Content-Type': 'application/json' };
  if (config.cfAccessClientId && config.cfAccessClientSecret) {
    headers['CF-Access-Client-Id'] = config.cfAccessClientId;
    headers['CF-Access-Client-Secret'] = config.cfAccessClientSecret;
  }

  const timeoutSignal = AbortSignal.timeout(10000);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const response = await fetchImpl(config.url, {
    method: 'POST',
    redirect: 'error',
    headers,
    body: JSON.stringify({ envelope, signature }),
    signal: combinedSignal
  });

  if (!response.ok) {
    return { ok: false, acknowledged: false, status: response.status };
  }
  const state = await response.json().catch(() => null);
  const acknowledged = state?.bridgeStatus === 'HEARTBEAT_OBSERVED';
  return { ok: acknowledged, acknowledged, status: response.status, state };
}

function defaultSleep(ms, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function runHeartbeatLoop(config, {
  fetchImpl = globalThis.fetch,
  signal,
  once = false,
  intervalMs = 15000,
  maxBackoffMs = 120000,
  sleep = defaultSleep,
  logger = console
} = {}) {
  let failures = 0;

  while (!signal?.aborted) {
    let acknowledged = false;
    try {
      const result = await sendHeartbeat(config, { fetchImpl, signal });
      acknowledged = result.acknowledged;
      if (acknowledged) {
        failures = 0;
        logger.log(new Date().toISOString(), 'HEARTBEAT_ACKNOWLEDGED');
      } else {
        failures += 1;
        logger.error(new Date().toISOString(), 'CONNECTION_UNVERIFIED', `HTTP_${result.status}`);
      }
    } catch (err) {
      if (signal?.aborted) break;
      failures += 1;
      logger.error(new Date().toISOString(), 'CONNECTION_UNVERIFIED', err?.name || 'REQUEST_FAILED');
    }

    if (once) {
      return { ok: acknowledged, failures };
    }

    const delayMs = failures === 0
      ? intervalMs
      : Math.min(maxBackoffMs, intervalMs * (2 ** Math.min(failures, 4)));
    await sleep(delayMs, signal);
  }

  return { ok: true, aborted: true, failures };
}

async function main() {
  const config = parseBridgeConfig(process.env);
  const once = process.argv.includes('--once');
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  const result = await runHeartbeatLoop(config, { once, signal: controller.signal });
  if (once && !result.ok) {
    process.exitCode = 1;
  }
}

const isEntrypoint = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  main().catch((err) => {
    console.error(new Date().toISOString(), 'BRIDGE_CONFIG_ERROR', err?.message || 'INVALID_CONFIG');
    process.exitCode = 1;
  });
}
