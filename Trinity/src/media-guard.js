// Fail closed: no implicit media provider, artifact or cost entitlement.
export function requireMediaEnabled(env) {
  if (env?.MEDIA_GENERATION_ENABLED !== 'true') throw new Error('MEDIA_BLOCKED: provider/cost authorization not configured');
  if (!env?.ARTIFACTS?.put || !env?.ARTIFACTS?.get) throw new Error('MEDIA_BLOCKED: private artifact storage unavailable');
}
export function assertJpeg(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 16 || bytes.length > 12_000_000 || bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) throw new Error('MEDIA_INVALID: expected JPEG');
  // Require a frame header with positive dimensions, rather than only magic bytes.
  for (let i=2;i+8<bytes.length;) {
    if (bytes[i++] !== 255) break;
    while (bytes[i]===255) i++;
    const marker=bytes[i++];
    if (marker===218 || marker===217) break;
    if (marker===1 || (marker>=208&&marker<=215)) continue;
    const size=(bytes[i]<<8)|bytes[i+1];
    if (size<2||i+size>bytes.length) break;
    if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker) && size>=8) {
      const height=(bytes[i+3]<<8)|bytes[i+4],width=(bytes[i+5]<<8)|bytes[i+6];
      if (width>0&&height>0) return {width,height};
    }
    i+=size;
  }
  throw new Error('MEDIA_INVALID: JPEG dimensions missing');
}
export function assertWebM(bytes) {
  if (!(bytes instanceof Uint8Array)||bytes.length<64||bytes.length>25_000_000 || bytes[0]!==26||bytes[1]!==69||bytes[2]!==223||bytes[3]!==163 || !new TextDecoder().decode(bytes.subarray(0,128)).includes('webm')) throw new Error('MEDIA_INVALID: expected WebM, transcoding required for other formats');
}
export async function writeVerifiedMedia(env,key,bytes,contentType,metadata) {
  await env.ARTIFACTS.put(key, bytes, {httpMetadata:{contentType},customMetadata:metadata});
  const stored=await env.ARTIFACTS.get(key);
  if (!stored || stored.httpMetadata?.contentType!==contentType || typeof stored.arrayBuffer!=='function') throw new Error('MEDIA_INVALID: storage readback unavailable');
  const readback=new Uint8Array(await stored.arrayBuffer());
  if (readback.length!==bytes.length || !readback.every((b,i)=>b===bytes[i])) throw new Error('MEDIA_INVALID: stored bytes mismatch');
  return true;
}
