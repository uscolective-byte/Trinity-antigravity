export const briefKeys = Object.freeze(['project', 'deliverables', 'fields', 'availability']);
const maxBytes = 8192;

export async function boundedBriefText(request) {
  const size = request.headers.get('content-length');
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > maxBytes)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decode = new TextDecoder('utf-8', { fatal: true });
  let count = 0, text = '';
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) return text + decode.decode();
      count += part.value.byteLength;
      if (count > maxBytes) return null;
      text += decode.decode(part.value, {stream:true});
    }
  } catch {
    return null;
  } finally { reader.cancel().catch(() => {}); reader.releaseLock(); }
}

function clean(s, length) {
  if (typeof s !== 'string') return null;
  const t = s.trim();
  return t.length <= length && !/[\x00-\x1f\x7f]/u.test(t) ? t : null;
}

function lines(x, max, length) {
  if (typeof x !== 'string') return null;
  const values = x.split(/\r?\n/).map(x => clean(x,length));
  if (values.some(x => x === null)) return null;
  const useful = values.filter(Boolean);
  return useful.length <= max ? useful : null;
}

export function parseHustleBrief(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== briefKeys.length ||
      !briefKeys.every(key => Object.hasOwn(input,key))) return null;
  const project = clean(input.project,100);
  const deliverables = lines(input.deliverables,8,220);
  const fields = lines(input.fields,8,80);
  const availability = clean(input.availability,160);
  if (!project || !deliverables?.length || !fields || availability === null) return null;
  return {project, deliverables, fields, availability};
}

export function hustleDraft(brief) {
  return {...brief, kind:'hustle-scope-draft-v1', actionReceipts:[]};
}
