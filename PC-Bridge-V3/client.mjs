import { randomBytes } from 'node:crypto';
import { sign, VERSION } from './protocol.mjs';
const {TRINITY_BRIDGE_URL,TRINITY_BRIDGE_KEY,TRINITY_DEVICE_ID}=process.env;
const url=new URL(TRINITY_BRIDGE_URL);
if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/v3/bridge') throw new Error('HTTPS bridge endpoint required');
if(!/^[a-zA-Z0-9_-]{1,80}$/.test(TRINITY_DEVICE_ID||'')||!TRINITY_BRIDGE_KEY||TRINITY_BRIDGE_KEY.length<32) throw new Error('Pairing configuration required');
async function heartbeat(){
  const envelope={version:VERSION,action:'heartbeat',deviceId:TRINITY_DEVICE_ID,nonce:randomBytes(16).toString('hex'),timestamp:Date.now()};
  try{
    const response=await fetch(url,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({envelope,signature:await sign(TRINITY_BRIDGE_KEY,envelope)}),signal:AbortSignal.timeout(10000)});
    if(!response.ok) throw new Error('HTTP '+response.status);
    const state=await response.json();
    console.log(new Date().toISOString(),state.bridgeStatus==='HEARTBEAT_OBSERVED'?'HEARTBEAT_ACKNOWLEDGED':'UNVERIFIED');
  }catch{console.error(new Date().toISOString(),'CONNECTION_UNVERIFIED');}
}
while(true){await heartbeat();await new Promise(resolve=>setTimeout(resolve,15000));}
