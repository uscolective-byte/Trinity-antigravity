const key = 'reviewed/legacy-v030-overview-r1.json';
const revision = 'legacy-v030-overview-r1';
const expected = '7ee8e603257afb3afb966a7fbb87814812dc646fc8645a4e1437e147511070cf';

// The portal has a separate curated bucket, never the original archives.
// Only this reviewed revision is read; the caller cannot select a bucket or key.
export async function readReviewedArchive(binding) {
  if (typeof binding?.get !== 'function') return {state:'not-configured'};
  let timer;
  try {
    const work = async () => {
      const object = await binding.get(key);
      if (!object || !Number.isSafeInteger(object.size) || object.size < 1 || object.size > 4096 ||
          typeof object.arrayBuffer !== 'function') return {state:'unavailable'};
      const bytes = await object.arrayBuffer();
      if (bytes.byteLength !== object.size) return {state:'unverified'};
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      const actual = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
      if (actual !== expected) return {state:'unverified'};
      const record = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      if (record.schema !== 'trinity-reviewed-archive-v1' || record.revision !== revision ||
          typeof record.title !== 'string' || typeof record.source !== 'string' ||
          !Array.isArray(record.sections) || !record.sections.every(x=>typeof x==='string')) return {state:'unverified'};
      return {state:'verified',record};
    };
    return await Promise.race([work(),new Promise(resolve=>{timer=setTimeout(()=>resolve({state:'unavailable'}),2500);})]);
  } catch { return {state:'unavailable'}; } finally {clearTimeout(timer);}
}
