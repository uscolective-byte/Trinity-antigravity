const FRESH_FOR_MS = 45_000;
const WAIT_MS = 1_500;
const result = (status, observedAt = null) => ({
  status, observedAt, scope: 'heartbeat-only', executionAvailable: false,
});

export async function readRebuildBridgeStatus(binding, {
  now = () => Date.now(), timeoutMs = WAIT_MS,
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
    if (data.bridgeStatus === 'HEARTBEAT_OBSERVED' && age <= FRESH_FOR_MS) {
      return result('recent-signal', new Date(seen).toISOString());
    }
    if (age > FRESH_FOR_MS && ['HEARTBEAT_OBSERVED', 'NOT_CONNECTED'].includes(data.bridgeStatus)) {
      return result('stale-signal', new Date(seen).toISOString());
    }
    return result('unverified');
  } catch {
    return result('unverified');
  } finally { clearTimeout(timer); }
}
