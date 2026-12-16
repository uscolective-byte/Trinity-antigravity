export const heartbeatPath = '/v1/heartbeat';
export const storePath = '/internal/record-training-heartbeat';
export const trainingDevice = 'basterix-training';
export const heartbeatAudience = 'pc-heartbeat-training.auru.dev';
const maxBytes = 768;
const skew = 45000;

export const signedBytes = (timestamp) => new TextEncoder().encode(
  'trinity:training-heartbeat:v1\n' + heartbeatAudience + '\n' + trainingDevice + '\n' + timestamp
);

async function smallBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return new TextDecoder('utf-8', {fatal:true}).decode(buffer.subarray(0,size));
      if (size + value.byteLength > maxBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      buffer.set(value,size);
      size += value.byteLength;
    }
  } finally { reader.releaseLock(); }
}

const reply = (status) => new Response(null,{status,headers:{'cache-control':'no-store'}});

export async function receiveTrainingHeartbeat(request, env, now = Date.now()) {
  const url = new URL(request.url);
  if (request.method !== 'POST' || url.hostname !== heartbeatAudience || url.pathname !== heartbeatPath || url.search)
    return reply(404);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return reply(415);
  if (!env?.TRAINING_HEARTBEAT_PUBLIC_JWK || env.BRIDGE_SUMMARY_DEVICE !== trainingDevice) return reply(503);
  let data;
  try {
    const body = await smallBody(request);
    if (body === null) return reply(413);
    data = JSON.parse(body);
  } catch { return reply(400); }
  if (!data || Object.keys(data).length !== 2 || !Number.isSafeInteger(data.timestamp) ||
      Math.abs(data.timestamp - now) > skew || typeof data.signature !== 'string' ||
      !/^[A-Za-z0-9_-]{342}$/.test(data.signature)) return reply(401);
  try {
    const config = JSON.parse(env.TRAINING_HEARTBEAT_PUBLIC_JWK);
    if (config.kty !== 'RSA' || config.e !== 'AQAB' || !/^[A-Za-z0-9_-]{342}$/.test(config.n)) return reply(503);
    const algorithm = 'RSASSA-PKCS1-v1_5';
    const key = await crypto.subtle.importKey('jwk',{kty:'RSA',e:config.e,n:config.n},{name:algorithm,hash:'SHA-256'},false,['verify']);
    const sig = Uint8Array.from(atob(data.signature.replace(/-/g,'+').replace(/_/g,'/')+'=='), c=>c.charCodeAt(0));
    if (!await crypto.subtle.verify(algorithm,key,sig,signedBytes(data.timestamp))) return reply(401);
  } catch { return reply(503); }
  try {
    const state = env.BRIDGE_STATE;
    const resp = await state.get(state.idFromName(trainingDevice)).fetch('https://bridge-state.internal'+storePath,{
      method:'POST', body:String(data.timestamp)
    });
    return reply([204,409].includes(resp.status) ? resp.status : 503);
  } catch { return reply(503); }
}

export async function recordTrainingHeartbeat(storage, timestamp, now = Date.now()) {
  if (!Number.isSafeInteger(timestamp) || Math.abs(timestamp-now) > skew) return reply(401);
  const updated = await storage.transaction(async (tx)=>{
    const prior = await tx.get('training-heartbeat-client-time');
    if (prior !== undefined && timestamp <= prior) return false;
    await tx.put('training-heartbeat-client-time',timestamp);
    await tx.put('lastSeen',now);
    return true;
  });
  return reply(updated ? 204 : 409);
}
