import { authenticate, connectionState } from './protocol.mjs';
import { readStoredBridgeSummary, summaryPath } from './summary.mjs';

import { recordTrainingHeartbeat, storePath, trainingDevice } from './training-ingress.mjs';

export async function resolveSecretValue(binding) {
  if (typeof binding === 'string') return binding.trim() || null;
  if (binding && typeof binding.get === 'function') {
    const value = await binding.get();
    if (typeof value === 'string') return value.trim() || null;
    if (value && typeof value === 'object' && typeof value.value === 'string') {
      return value.value.trim() || null;
    }
  }
  return null;
}

export async function resolveBridgeKey(env) {
  return resolveSecretValue(env?.BRIDGE_KEY);
}

export async function resolveBridgeKeys(env) {
  const candidates = [env?.BRIDGE_KEY, env?.BRIDGE_KEY_NEXT, env?.BRIDGE_KEY_PREVIOUS];
  const resolved = [];
  for (const candidate of candidates) {
    const value = await resolveSecretValue(candidate);
    if (value && value.length >= 32 && !resolved.includes(value)) {
      resolved.push(value);
    }
  }
  return resolved;
}

export class BridgeState {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async scheduleCleanupAlarmIfNeeded(now) {
    const existingAlarm = typeof this.ctx.storage.getAlarm === 'function'
      ? await this.ctx.storage.getAlarm()
      : null;
    if (existingAlarm === null || existingAlarm === undefined || existingAlarm <= now) {
      await this.ctx.storage.setAlarm(now + 60000);
    }
  }

  async fetch(request) {
    // Only the named internal entrypoint can send this path to the private object.
    if (new URL(request.url).pathname === summaryPath && request.method === 'GET') {
      return readStoredBridgeSummary(this.ctx.storage);
    }
    if (new URL(request.url).pathname === storePath) {
      if (request.method !== 'POST' || this.env?.BRIDGE_SUMMARY_DEVICE !== trainingDevice ||
          !this.env.TRAINING_HEARTBEAT_PUBLIC_JWK) return new Response(null,{status:404});
      return recordTrainingHeartbeat(this.ctx.storage, Number(await request.text()));
    }
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const body = await request.text();
    if (body.length > 4096) return new Response(null, { status: 413 });
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return new Response(null, { status: 400 });
    }
    const { envelope, signature } = data || {};
    const now = Date.now();
    const keys = await resolveBridgeKeys(this.env).catch(() => []);
    if (envelope?.action === 'status') {
      const readKey = await resolveSecretValue(this.env.BRIDGE_STATUS_KEY).catch(() => null);
      if (readKey?.length >= 32 && !keys.includes(readKey)) keys.push(readKey);
    }
    if (keys.length === 0) {
      return Response.json({ error: 'BRIDGE_KEY_NOT_CONFIGURED' }, { status: 503 });
    }

    const consumeNonce = async (_device, nonce, expires) => {
      return this.ctx.storage.transaction(async (tx) => {
        const key = 'nonce:' + nonce;
        if (await tx.get(key)) return false;
        await tx.put(key, expires);
        return true;
      });
    };

    let accepted = false;
    for (const secret of keys) {
      const ok = await authenticate(secret, envelope, signature, consumeNonce, now).catch(() => false);
      if (ok) {
        accepted = true;
        break;
      }
    }

    if (!accepted) return Response.json({ error: 'AUTHENTICATION_FAILED' }, { status: 401 });
    if (envelope.action === 'heartbeat') await this.ctx.storage.put('lastSeen', now);
    await this.scheduleCleanupAlarmIfNeeded(now);
    return Response.json(connectionState(await this.ctx.storage.get('lastSeen'), now), {
      headers: { 'Cache-Control': 'no-store' }
    });
  }

  async alarm() {
    const entries = await this.ctx.storage.list({ prefix: 'nonce:' });
    const now = Date.now();
    let hasRemaining = false;
    for (const [key, expiry] of entries) {
      if (expiry <= now) {
        await this.ctx.storage.delete(key);
      } else {
        hasRemaining = true;
      }
    }
    if (hasRemaining) await this.ctx.storage.setAlarm(now + 60000);
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/v3/bridge' || request.method !== 'POST') {
      return new Response(null, { status: 404 });
    }
    const body = await request.text();
    if (body.length > 4096) return new Response(null, { status: 413 });
    let device;
    try {
      device = JSON.parse(body).envelope.deviceId;
    } catch {
      return new Response(null, { status: 400 });
    }
    if (typeof device !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(device)) {
      return new Response(null, { status: 400 });
    }
    return env.BRIDGE_STATE.get(env.BRIDGE_STATE.idFromName(device)).fetch(
      new Request(request.url, { method: 'POST', body })
    );
  }
};
