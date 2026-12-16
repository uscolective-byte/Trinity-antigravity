import { connectionState } from './protocol.mjs';

export const summaryPath = '/internal/read-summary';
const fixedDevice = /^[a-zA-Z0-9_-]{1,80}$/;

export async function readBoundBridgeSummary(env) {
  const device = env?.BRIDGE_SUMMARY_DEVICE;
  const state = env?.BRIDGE_STATE;
  if (typeof device !== 'string' || !fixedDevice.test(device) || !state) {
    throw Error('Bridge summary is not configured');
  }
  const response = await state.get(state.idFromName(device)).fetch(
    new Request('https://bridge-state.internal' + summaryPath, { signal: AbortSignal.timeout(1000) }),
  );
  if (!response.ok) throw Error('Bridge summary unavailable');
  const data = await response.json();
  if (data?.executionAvailable !== false || data?.verifiedExecution !== false ||
      !['HEARTBEAT_OBSERVED','NOT_CONNECTED'].includes(data.bridgeStatus) ||
      (data.lastSeen === null ? data.bridgeStatus !== 'NOT_CONNECTED' :
       !Number.isSafeInteger(data.lastSeen) || data.lastSeen < 1 || data.lastSeen > Date.now())) {
    throw Error('Invalid heartbeat summary');
  }
  return {bridgeStatus:data.bridgeStatus,lastSeen:data.lastSeen,executionAvailable:false,verifiedExecution:false};
}

export async function readStoredBridgeSummary(storage, now = Date.now()) {
  const lastSeen = await storage.get('lastSeen');
  if (lastSeen !== undefined && lastSeen !== null &&
      (!Number.isSafeInteger(lastSeen) || lastSeen < 1 || lastSeen > now)) {
    return Response.json({error:'invalid-heartbeat-state'},{status:503});
  }
  return Response.json({...connectionState(lastSeen,now),lastSeen:lastSeen ?? null},{headers:{'cache-control':'no-store'}});
}
