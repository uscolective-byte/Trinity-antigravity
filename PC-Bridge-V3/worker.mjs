import { authenticate, connectionState } from './protocol.mjs';
export class BridgeState {
  constructor(ctx, env) { this.ctx=ctx; this.env=env; }
  async fetch(request) {
    if(request.method!=='POST') return new Response(null,{status:405});
    const body=await request.text();
    if(body.length>4096) return new Response(null,{status:413});
    let data; try {data=JSON.parse(body);} catch {return new Response(null,{status:400});}
    const {envelope,signature}=data;
    const now=Date.now();
    const accepted=await authenticate(this.env.BRIDGE_KEY,envelope,signature,async(device,nonce,expires)=>{
      return this.ctx.storage.transaction(async tx=>{
        const key='nonce:'+nonce;
        if(await tx.get(key)) return false;
        await tx.put(key,expires);
        return true;
      });
    },now).catch(()=>false);
    if(!accepted) return Response.json({error:'AUTHENTICATION_FAILED'},{status:401});
    if(envelope.action==='heartbeat') await this.ctx.storage.put('lastSeen',now);
    await this.ctx.storage.setAlarm(now+60000);
    return Response.json(connectionState(await this.ctx.storage.get('lastSeen'),now),{headers:{'Cache-Control':'no-store'}});
  }
  async alarm(){
    const entries=await this.ctx.storage.list({prefix:'nonce:'});
    const now=Date.now();
    for(const [key,expiry] of entries) if(expiry<=now) await this.ctx.storage.delete(key);
    if([...entries.values()].some(expiry=>expiry>now)) await this.ctx.storage.setAlarm(now+60000);
  }
}
export default {async fetch(request,env){
  if(new URL(request.url).pathname!=='/v3/bridge'||request.method!=='POST') return new Response(null,{status:404});
  const body=await request.text();
  if(body.length>4096) return new Response(null,{status:413});
  let device;try{device=JSON.parse(body).envelope.deviceId;}catch{return new Response(null,{status:400});}
  if(typeof device!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(device)) return new Response(null,{status:400});
  return env.BRIDGE_STATE.get(env.BRIDGE_STATE.idFromName(device)).fetch(new Request(request.url,{method:'POST',body}));
}};
