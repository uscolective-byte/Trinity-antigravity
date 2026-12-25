// Patch candidate for Trinity's existing owner-only auru.space -> auru.dev preview chain.
// This module accepts one owner-approved original logo; it does not create any site or image.
const LOGO_SHA='0f52e1a5c0bf78ac04481cd8a7e76f080aa10788ac75d8b42b9b68b17a5b14e4';
const LOGO_BYTES=578836;
const LOGO_KEY='academy-assets/v1/usw/'+LOGO_SHA+'/10075.png';
export const INTAKE_PATH='/trinity-rebuild/academy/assets/usw/10075.png';
export const READ_PATH='/trinity-rebuild/sites/preview/usw-assets/'+LOGO_SHA+'/10075.png';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'};
const json=(state,status,extra={})=>new Response(JSON.stringify({state,...extra}),{status,headers:{...headers,'content-type':'application/json'}});
function storageAllowed(proof, now=Date.now()){
  // Must come from authenticated control-plane allowance data, never from chat, HTTP body or model.
  // Standard/free allowance alone is NOT a hard no-extra-charge guarantee, especially R2.
  return proof?.provider==='cloudflare'&&proof?.account==='Basterix31'&&proof?.products?.r2?.hardZeroIncrementalCost===true&&proof?.products?.workers?.hardZeroIncrementalCost===true&&
    Number.isFinite(proof.checkedAt)&&proof.checkedAt<=now&&now-proof.checkedAt<=300000;
}
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')}
function png(bytes){if(bytes.length!==LOGO_BYTES||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return false;
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return dv.getUint32(8)===13&&dv.getUint32(12)===0x49484452&&dv.getUint32(16)===1254&&dv.getUint32(20)===1254;
}
async function readLimited(stream){if(!stream)return null;const reader=stream.getReader();const out=new Uint8Array(LOGO_BYTES);let offset=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>LOGO_BYTES){await reader.cancel();return null}out.set(value,offset);offset+=value.byteLength}return offset===LOGO_BYTES?out:null;}catch{return null}finally{reader.releaseLock()}}
async function readOriginal(bucket){const obj=await bucket.get(LOGO_KEY);if(!obj||obj.size!==LOGO_BYTES||typeof obj.arrayBuffer!=='function')return null;const bytes=new Uint8Array(await obj.arrayBuffer());return png(bytes)&&await digest(bytes)===LOGO_SHA?bytes:null}
export async function handleUSWLogoUpload(request,bucket,{ownerVerified=false,zeroCostProof=null}={}){
  const u=new URL(request.url);if(u.origin!=='https://auru.space'||u.pathname!==INTAKE_PATH||u.search)return json('not-found',404);
  if(!ownerVerified||request.headers.get('origin')!==u.origin)return json('owner-required',403);
  if(request.method!=='POST')return json('method-not-allowed',405);
  if(!storageAllowed(zeroCostProof))return json('cost-unverified',503);
  if(typeof bucket?.get!=='function'||typeof bucket?.put!=='function')return json('storage-unconfigured',503);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='image/png')return json('unsupported-media-type',415);
  if(request.headers.has('content-length')&&Number(request.headers.get('content-length'))!==LOGO_BYTES)return json('asset-size-mismatch',400);
  const bytes=await readLimited(request.body);
  if(!bytes||!png(bytes)||await digest(bytes)!==LOGO_SHA)return json('asset-integrity-mismatch',400);
  try{
    // Conditional create prevents overwrite; on replay, read back immutable original.
    const put=await bucket.put(LOGO_KEY,bytes,{httpMetadata:{contentType:'image/png'},onlyIf:new Headers({'If-None-Match':'*'})});
    const stored=await readOriginal(bucket);
    if(!stored)return json('asset-readback-failed',503);
    return json(put===null?'existing-asset-verified':'asset-stored-verified',200,{receipt:{effect:'academy-logo-storage',sha256:LOGO_SHA,bytes:LOGO_BYTES,artifact:LOGO_KEY,readbackVerified:true},previewAssetUrl:'https://auru.dev'+READ_PATH});
  }catch{return json('storage-unavailable',503)}
}
export async function serveUSWLogo(request,bucket,{ownerVerified=false,zeroCostProof=null}={}){
  const u=new URL(request.url);if(u.origin!=='https://auru.dev'||u.pathname!==READ_PATH||u.search)return json('not-found',404);
  if(!ownerVerified)return json('owner-required',403);
  if(request.method!=='GET')return json('method-not-allowed',405);
  if(!storageAllowed(zeroCostProof))return json('cost-unverified',503);
  if(typeof bucket?.get!=='function')return json('storage-unconfigured',503);
  try{const bytes=await readOriginal(bucket);if(!bytes)return json('missing-or-invalid-asset',404);
    return new Response(bytes,{headers:{...headers,'content-type':'image/png','content-length':String(bytes.byteLength),'content-security-policy':"default-src 'none'; frame-ancestors 'none'"}});
  }catch{return json('storage-unavailable',503)}
}
