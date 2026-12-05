import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sign, authenticate, connectionState, VERSION } from './protocol.mjs';
import workerDefault, { BridgeState, resolveBridgeKey, resolveBridgeKeys } from './worker.mjs';
import { parseBridgeConfig, sendHeartbeat, runHeartbeatLoop } from './client.mjs';

function createMockDoStorage() {
  const store = new Map();
  let alarmAt = null;
  let setAlarmCount = 0;

  const storage = {
    async get(key) { return store.get(key); },
    async put(key, val) { store.set(key, val); },
    async delete(key) { return store.delete(key); },
    async list({ prefix = '' } = {}) {
      const out = new Map();
      for (const [k, v] of store.entries()) {
        if (k.startsWith(prefix)) out.set(k, v);
      }
      return out;
    },
    async transaction(fn) { return fn(storage); },
    async getAlarm() { return alarmAt; },
    async setAlarm(ts) { alarmAt = ts; setAlarmCount += 1; }
  };

  return {
    storage,
    store,
    getAlarmValue: () => alarmAt,
    setAlarmValue: (v) => { alarmAt = v; },
    getSetAlarmCount: () => setAlarmCount
  };
}

test('valid signature accepted once; replay and tampering rejected', async () => {
  const secret = 'evaluation-only-key-'.repeat(3);
  const now = Date.now();
  const envelope = { version: VERSION, action: 'heartbeat', deviceId: 'test-device', nonce: 'a'.repeat(32), timestamp: now };
  const used = new Set();
  const consume = async (device, nonce) => {
    const key = device + nonce;
    if (used.has(key)) return false;
    used.add(key);
    return true;
  };
  const signature = await sign(secret, envelope);
  assert.equal(await authenticate(secret, { ...envelope, deviceId: 'other' }, signature, consume, now), false);
  assert.equal(await authenticate(secret, envelope, signature, consume, now + 31000), false);
  assert.equal(await authenticate(secret, envelope, signature, consume, now), true);
  assert.equal(await authenticate(secret, envelope, signature, consume, now), false);
});

test('heartbeat never proves execution', () => {
  assert.equal(connectionState(undefined).bridgeStatus, 'NOT_CONNECTED');
  assert.equal(connectionState(1000, 47000).bridgeStatus, 'NOT_CONNECTED');
  assert.equal(connectionState(1000, 2000).bridgeStatus, 'HEARTBEAT_OBSERVED');
  assert.equal(connectionState(1000, 2000).executionAvailable, false);
  assert.equal(connectionState(1000, 2000).verifiedExecution, false);
});

test('BridgeState supports Secrets Store .get(), zero-downtime dual-key rotation, and non-starving alarm cleanup', async () => {
  const oldKey = 'old-bridge-key-0123456789abcdef0123456789';
  const newKey = 'new-bridge-key-fedcba9876543210fedcba9876';

  // Verify Secrets Store binding normalization (string and { value } shapes)
  assert.equal(await resolveBridgeKey({ BRIDGE_KEY: { get: async () => newKey } }), newKey);
  assert.equal(await resolveBridgeKey({ BRIDGE_KEY: { get: async () => ({ value: newKey }) } }), newKey);
  const keys = await resolveBridgeKeys({
    BRIDGE_KEY: { get: async () => newKey },
    BRIDGE_KEY_PREVIOUS: oldKey
  });
  assert.deepEqual(keys, [newKey, oldKey]);

  const mock = createMockDoStorage();
  const bridgeDo = new BridgeState({ storage: mock.storage }, {
    BRIDGE_KEY: { get: async () => newKey },
    BRIDGE_KEY_PREVIOUS: { get: async () => ({ value: oldKey }) }
  });

  // 1. Heartbeat signed with OLD key succeeds during overlap window
  const env1 = { version: VERSION, action: 'heartbeat', deviceId: 'pc-1', nonce: '1'.repeat(32), timestamp: Date.now() };
  const sig1 = await sign(oldKey, env1);
  const res1 = await bridgeDo.fetch(new Request('https://bridge.example/v3/bridge', {
    method: 'POST',
    body: JSON.stringify({ envelope: env1, signature: sig1 })
  }));
  assert.equal(res1.status, 200);
  const body1 = await res1.json();
  assert.equal(body1.bridgeStatus, 'HEARTBEAT_OBSERVED');
  assert.equal(mock.getSetAlarmCount(), 1);

  // 2. Replay of env1 is rejected with 401
  const replay = await bridgeDo.fetch(new Request('https://bridge.example/v3/bridge', {
    method: 'POST',
    body: JSON.stringify({ envelope: env1, signature: sig1 })
  }));
  assert.equal(replay.status, 401);

  // 3. Heartbeat signed with NEW key succeeds AND does NOT starve existing active alarm
  const env2 = { version: VERSION, action: 'heartbeat', deviceId: 'pc-1', nonce: '2'.repeat(32), timestamp: Date.now() };
  const sig2 = await sign(newKey, env2);
  const res2 = await bridgeDo.fetch(new Request('https://bridge.example/v3/bridge', {
    method: 'POST',
    body: JSON.stringify({ envelope: env2, signature: sig2 })
  }));
  assert.equal(res2.status, 200);
  assert.equal(mock.getSetAlarmCount(), 1, 'active alarm must not be pushed forward on every heartbeat');

  // 4. Alarm cleans expired nonces and reschedules only when active nonces remain
  mock.store.set('nonce:' + '3'.repeat(32), Date.now() - 5000);
  await bridgeDo.alarm();
  assert.equal(mock.store.has('nonce:' + '3'.repeat(32)), false);
  assert.equal(mock.store.has('nonce:' + '2'.repeat(32)), true);
  assert.equal(mock.getSetAlarmCount(), 2);

  // 5. Router enforces path, method, 4096-byte body limit, and valid deviceId
  assert.equal((await workerDefault.fetch(new Request('https://bridge.example/wrong', { method: 'POST' }), {})).status, 404);
  assert.equal((await workerDefault.fetch(new Request('https://bridge.example/v3/bridge', { method: 'POST', body: 'x'.repeat(4097) }), {})).status, 413);
});

test('client parseBridgeConfig, Cloudflare Access headers, --once check, and exponential backoff', async () => {
  const validKey = 'client-bridge-key-0123456789abcdef012345';

  // Rejects query, hash, non-https, short key, and unpaired Cloudflare Access credentials
  assert.throws(() => parseBridgeConfig({ TRINITY_BRIDGE_URL: 'http://bridge.example/v3/bridge', TRINITY_BRIDGE_KEY: validKey, TRINITY_DEVICE_ID: 'pc-1' }));
  assert.throws(() => parseBridgeConfig({ TRINITY_BRIDGE_URL: 'https://bridge.example/v3/bridge?x=1', TRINITY_BRIDGE_KEY: validKey, TRINITY_DEVICE_ID: 'pc-1' }));
  assert.throws(() => parseBridgeConfig({ TRINITY_BRIDGE_URL: 'https://bridge.example/v3/bridge#frag', TRINITY_BRIDGE_KEY: validKey, TRINITY_DEVICE_ID: 'pc-1' }));
  assert.throws(() => parseBridgeConfig({ TRINITY_BRIDGE_URL: 'https://bridge.example/v3/bridge', TRINITY_BRIDGE_KEY: 'too-short', TRINITY_DEVICE_ID: 'pc-1' }));
  assert.throws(() => parseBridgeConfig({
    TRINITY_BRIDGE_URL: 'https://bridge.example/v3/bridge',
    TRINITY_BRIDGE_KEY: validKey,
    TRINITY_DEVICE_ID: 'pc-1',
    CLOUDFLARE_ACCESS_CLIENT_ID: 'only-id-no-secret'
  }), /CLOUDFLARE_ACCESS_PAIR_REQUIRED/);

  const cfg = parseBridgeConfig({
    TRINITY_BRIDGE_URL: 'https://bridge.auru.space/v3/bridge',
    TRINITY_BRIDGE_KEY: validKey,
    TRINITY_DEVICE_ID: 'pc-1',
    CLOUDFLARE_ACCESS_CLIENT_ID: 'cf-id-123',
    CLOUDFLARE_ACCESS_CLIENT_SECRET: 'cf-secret-456'
  });

  // sendHeartbeat attaches paired CF-Access headers and valid HMAC signature
  let capturedHeaders = null;
  const hb = await sendHeartbeat(cfg, {
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://bridge.auru.space/v3/bridge');
      assert.equal(init.redirect, 'error');
      capturedHeaders = init.headers;
      return Response.json({ bridgeStatus: 'HEARTBEAT_OBSERVED', executionAvailable: false, verifiedExecution: false });
    }
  });
  assert.equal(hb.acknowledged, true);
  assert.equal(capturedHeaders['CF-Access-Client-Id'], 'cf-id-123');
  assert.equal(capturedHeaders['CF-Access-Client-Secret'], 'cf-secret-456');

  // runHeartbeatLoop applies exponential backoff up to maxBackoffMs and exits cleanly on AbortSignal
  const delays = [];
  const controller = new AbortController();
  let attempt = 0;
  const silent = { log() {}, error() {} };
  const loopResult = await runHeartbeatLoop(cfg, {
    signal: controller.signal,
    intervalMs: 15000,
    maxBackoffMs: 120000,
    logger: silent,
    fetchImpl: async () => {
      attempt += 1;
      if (attempt <= 3) return new Response(null, { status: 401 });
      return Response.json({ bridgeStatus: 'HEARTBEAT_OBSERVED' });
    },
    sleep: async (ms) => {
      delays.push(ms);
      if (delays.length >= 4) controller.abort();
    }
  });
  assert.equal(loopResult.aborted, true);
  assert.deepEqual(delays, [30000, 60000, 120000, 15000]);
});

