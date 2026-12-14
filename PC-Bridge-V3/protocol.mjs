// Shared protocol for Node.js and Cloudflare Workers.
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
export const VERSION = '3.0.0';
export async function sign(secret, envelope) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('PAIRING_KEY_REQUIRED');
  const key = await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(JSON.stringify(envelope))));
}
export async function authenticate(secret, envelope, signature, consumeNonce, now = Date.now()) {
  if (!envelope || envelope.version !== VERSION || !['heartbeat','status'].includes(envelope.action) ||
      typeof envelope.deviceId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(envelope.deviceId) ||
      typeof envelope.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(envelope.nonce) ||
      !Number.isSafeInteger(envelope.timestamp) || Math.abs(now-envelope.timestamp)>30000 ||
      typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = await sign(secret,envelope);
  let difference=0;
  for(let i=0;i<64;i++) difference |= expected.charCodeAt(i)^signature.charCodeAt(i);
  if(difference!==0) return false;
  // Must be an atomic, durable, device-scoped insert with expiration.
  return (await consumeNonce(envelope.deviceId,envelope.nonce,now+60000)) === true;
}
export function connectionState(lastSeen, now=Date.now()) {
  const connected = Number.isSafeInteger(lastSeen) && lastSeen<=now && now-lastSeen<=45000;
  return {bridgeStatus:connected?'HEARTBEAT_OBSERVED':'NOT_CONNECTED',executionAvailable:false,verifiedExecution:false};
}

export async function authenticateAction(secret, envelope, signature, consumeNonce, now = Date.now()) {
  if (!envelope || envelope.version !== VERSION || !['open_file', 'open_url'].includes(envelope.action) ||
      typeof envelope.deviceId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(envelope.deviceId) ||
      typeof envelope.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(envelope.nonce) ||
      !Number.isSafeInteger(envelope.timestamp) || Math.abs(now - envelope.timestamp) > 30000 ||
      typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return false;

  if (envelope.action === 'open_file') {
    if (typeof envelope.relativePath !== 'string' || !envelope.relativePath.trim() || envelope.relativePath.length > 500) return false;
    if (envelope.mode !== undefined && !['reveal_or_open', 'open'].includes(envelope.mode)) return false;
  }
  if (envelope.action === 'open_url') {
    if (typeof envelope.url !== 'string' || !envelope.url.startsWith('https://') || envelope.url.length > 2048) return false;
  }

  const expected = await sign(secret, envelope);
  let difference = 0;
  for (let i = 0; i < 64; i++) difference |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  if (difference !== 0) return false;
  return (await consumeNonce(envelope.deviceId, envelope.nonce, now + 60000)) === true;
}

