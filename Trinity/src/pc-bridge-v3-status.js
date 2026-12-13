import { sign, VERSION } from '../../PC-Bridge-V3/protocol.mjs';

const result = (status, available = false, heartbeatObserved = false, reason) => ({
  available, status, heartbeat_observed: heartbeatObserved, execution_available: false,
  ...(reason ? {reason} : {})
});

async function readProductionSummary(binding) {
  let timer;
  try {
    const data = await Promise.race([
      binding.readStatus(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new DOMException('Bridge deadline exceeded','TimeoutError')), 4000);
      })
    ]);
    if (data?.executionAvailable !== false || data?.verifiedExecution !== false) {
      return result('unverified',false,false,'unsupported_bridge_response');
    }
    const now = Date.now();
    const seen = data.lastSeen;
    if (seen !== null && (!Number.isSafeInteger(seen) || seen < 1 || seen > now)) {
      return result('unverified',false,false,'unsupported_bridge_response');
    }
    if (data.bridgeStatus === 'HEARTBEAT_OBSERVED' && seen !== null && now - seen <= 45000) {
      return result('heartbeat_observed',true,true);
    }
    if (data.bridgeStatus === 'NOT_CONNECTED' || (data.bridgeStatus === 'HEARTBEAT_OBSERVED' && seen !== null)) {
      return result('no_recent_heartbeat',true,false);
    }
    return result('unverified',false,false,'unsupported_bridge_response');
  } catch (error) {
    return result('unverified',false,false,error?.name === 'TimeoutError' ? 'bridge_timeout' : 'bridge_unavailable');
  } finally {
    clearTimeout(timer);
  }
}

export async function getPCBridgeV3Status(env) {
  // Service binding calls the named Cloudflare entrypoint, not a public URL.
  // Never invoke command or job methods from this owner-only status route.
  if (env?.PC_BRIDGE_V3_SUMMARY) return readProductionSummary(env.PC_BRIDGE_V3_SUMMARY);
  const binding = env?.PC_BRIDGE_V3_STATUS;
  const deviceId = env?.PC_BRIDGE_V3_STATUS_DEVICE_ID;
  const key = env?.PC_BRIDGE_V3_STATUS_KEY;
  if (typeof binding?.fetch !== 'function' || typeof key !== 'string' || key.trim().length < 32 ||
      typeof deviceId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(deviceId)) {
    return result('not_configured',false,false,'status_configuration_missing');
  }
  try {
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)), x=>x.toString(16).padStart(2,'0')).join('');
    const envelope={version:VERSION,action:'status',deviceId,nonce,timestamp:Date.now()};
    const signature=await sign(key.trim(),envelope);
    const response=await binding.fetch('https://pc-bridge-v3.internal/v3/bridge',{
      method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.timeout(4000),body:JSON.stringify({envelope,signature})
    });
    if(!response.ok) {
      const reason = response.status === 401 || response.status === 403
        ? 'bridge_rejected_status_request' : 'bridge_unavailable';
      return result('unverified',false,false,reason);
    }
    const data=await response.json().catch(()=>null);
    if(data?.executionAvailable!==false||data?.verifiedExecution!==false) return result('unverified',false,false,'unsupported_bridge_response');
    if(data.bridgeStatus==='HEARTBEAT_OBSERVED') return result('heartbeat_observed',true,true);
    if(data.bridgeStatus==='NOT_CONNECTED') return result('no_recent_heartbeat',true,false);
    return result('unverified',false,false,'unsupported_bridge_response');
  }catch(error){
    const reason = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      ? 'bridge_timeout' : 'bridge_unavailable';
    return result('unverified',false,false,reason);
  }
}
