export const H = 'hustle-os.internal';
export const idOK = (x) => typeof x === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(x);
export const json = (v, status=200) => Response.json(v, {status, headers:{'Cache-Control':'no-store'}});
export class Fault extends Error { constructor(status, message){super(message);this.status=status;} }

export async function boundedJSON(request, max=16384) {
  if (!request.body || !request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) throw new Fault(415,'Expected JSON.');
  const input=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0, text='';
  try {
    for (;;) {
      const {value,done}=await input.read(); if(done)break;
      bytes+=value.byteLength; if(bytes>max){await input.cancel();throw new Fault(413,'Request too large.');}
      text+=decoder.decode(value,{stream:true});
    }
    const value=JSON.parse(text+decoder.decode());
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Expected object.');
    return value;
  } catch(e) { if(e instanceof Fault)throw e; throw new Fault(400,'Invalid JSON.'); }
  finally {input.releaseLock();}
}

export function only(data,keys){if(Object.keys(data).some(k=>!keys.includes(k)))throw new Fault(400,'Unexpected field.');}
export function needID(value){if(!idOK(value))throw new Fault(400,'Invalid reference.');return value;}

export async function call(binding,path,body,host=H,timeout=5000) {
  if(!binding?.fetch)throw new Fault(503,'Required service is unavailable.');
  let response;
  try { response=await binding.fetch('https://'+host+path, {
    method:body===undefined?'GET':'POST', redirect:'manual',signal:AbortSignal.timeout(timeout),
    ...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  }); }catch{throw new Fault(503,'Required service did not respond.');}
  if(!response.ok)throw new Fault([400,404,409].includes(response.status)?response.status:503,'Required service rejected the operation.');
  try { return await response.json(); } catch {throw new Fault(503,'Invalid service response.');}
}

export function service(name,route){return {async fetch(request,env){
  const url=new URL(request.url);
  if(url.hostname!==H)return new Response(null,{status:404});
  try {return await route(request,env,url,name);}
  catch(e){return json({ok:false,error:e instanceof Fault?e.message:'Operation unavailable.'},e instanceof Fault?e.status:503);}
}};}
