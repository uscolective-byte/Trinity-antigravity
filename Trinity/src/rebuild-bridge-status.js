const FRESH_FOR_MS = 45_000;
const MINUTE_HEARTBEAT_FRESH_FOR_MS = 90_000; // One-minute Windows task plus scheduling jitter.
const WAIT_MS = 1_500;
const result = (status, observedAt = null) => ({
  status, observedAt, scope: 'heartbeat-only', executionAvailable: false,
});

export async function readRebuildBridgeStatus(binding, {
  now = () => Date.now(), timeoutMs = WAIT_MS, minuteHeartbeat = false,
} = {}) {
  if (typeof binding?.readStatus !== 'function') return result('not-configured');
  let timer;
  try {
    const end = Symbol('timeout');
    const data = await Promise.race([
      Promise.resolve().then(() => binding.readStatus()),
      new Promise((resolve) => { timer = setTimeout(() => resolve(end), timeoutMs); }),
    ]);
    if (data === end || data?.executionAvailable !== false || data?.verifiedExecution !== false) {
      return result('unverified');
    }
    const seen = data.lastSeen;
    const sampledAt = now();
    if (seen === null && data.bridgeStatus === 'NOT_CONNECTED') return result('no-signal');
    if (!Number.isSafeInteger(seen) || seen < 1 || seen > sampledAt) return result('unverified');
    const age = sampledAt - seen;
    const heartbeat = data.bridgeStatus === 'HEARTBEAT_OBSERVED';
    const recognized = heartbeat || data.bridgeStatus === 'NOT_CONNECTED';
    if (!recognized) return result('unverified');
    const freshForMs = minuteHeartbeat ? MINUTE_HEARTBEAT_FRESH_FOR_MS : FRESH_FOR_MS;
    // The dedicated Dell RPC returns the last verified receipt even after its
    // generic status becomes NOT_CONNECTED. Evaluate age for this device's cadence.
    if ((heartbeat || minuteHeartbeat) && age <= freshForMs) {
      return result('recent-signal', new Date(seen).toISOString());
    }
    if (age > freshForMs) {
      return result('stale-signal', new Date(seen).toISOString());
    }
    return result('unverified');
  } catch {
    return result('unverified');
  } finally { clearTimeout(timer); }
}
