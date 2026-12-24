const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const maxTokenBytes = 16_384;
const maxKeySetBytes = 32_768;

function decode(part) {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error('Invalid JWT segment');
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
}
function trustedIssuer(value) {
  if (typeof value !== 'string' || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(value)) return null;
  return value;
}
async function publicKeys(response) {
  if (!response.ok || !response.body) return [];
  const reader = response.body.getReader();
  try {
    let count = 0;
    let text = '';
    const streamDecoder = new TextDecoder('utf-8', { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > maxKeySetBytes) {
        reader.cancel().catch(() => {});
        return [];
      }
      text += streamDecoder.decode(value, { stream: true });
    }
    const keys = JSON.parse(text + streamDecoder.decode())?.keys;
    return Array.isArray(keys) ? keys : [];
  } catch {
    reader.cancel().catch(() => {});
    return [];
  } finally { reader.releaseLock(); }
}

function fallbackKeys(env, now) {
  const validUntil = Number(env?.ACCESS_JWKS_VALID_UNTIL);
  const raw = env?.ACCESS_JWKS_FALLBACK;
  if (!Number.isSafeInteger(validUntil) || validUntil <= now || validUntil > now + 172800 ||
      typeof raw !== 'string' || raw.length > maxKeySetBytes) return [];
  try {
    const keys = JSON.parse(raw)?.keys;
    return Array.isArray(keys) ? keys : [];
  } catch { return []; }
}

function readAccessAssertion(request) {
  const assertion = request.headers.get('cf-access-jwt-assertion');
  if (assertion) return assertion;
  // Browser requests can carry a signed app cookie even when the route strips the header.
  const cookies = request.headers.get('cookie')?.split(';') ?? [];
  const matches = cookies.map((cookie) => cookie.trim()).filter((cookie) => cookie.startsWith('CF_Authorization='));
  return matches.length === 1 ? matches[0].slice('CF_Authorization='.length) : null;
}

const defaultFetchKeys = (url, init) => fetch(url, init);
// Reuse only parsed public keys, never a request-scoped fetch or stream.
const keyCacheMs = 30_000;
let cachedKeySet;
let keyRequestSequence = 0;
async function loadLiveKeys(issuer, fetchKeys) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetchKeys(issuer + '/cdn-cgi/access/certs', {
      redirect: 'manual', signal: controller.signal,
      headers: { accept: 'application/json', 'user-agent': 'Trinity-Access-JWKS/1' },
    });
    if (response.url && new URL(response.url).origin !== issuer) return undefined;
    if (!response.ok) return null;
    return await publicKeys(response);
  } catch { return null; }
  finally { clearTimeout(timeout); }
}
async function liveKeys(issuer, fetchKeys) {
  if (fetchKeys !== defaultFetchKeys) return loadLiveKeys(issuer, fetchKeys);
  const nowMs = Date.now();
  if (cachedKeySet?.issuer === issuer && cachedKeySet.expires > nowMs) return cachedKeySet.keys;
  const sequence = ++keyRequestSequence;
  const keys = await loadLiveKeys(issuer, fetchKeys);
  if (sequence === keyRequestSequence) {
    cachedKeySet = keys?.length && Date.now() < nowMs + keyCacheMs
      ? { issuer, keys, expires: nowMs + keyCacheMs }
      : undefined;
  }
  return keys;
}

// Grant shared project-owner identity only from the server-verified portal scope.
// A malformed or absent opt-in never promotes additional allowed accounts.
const portalScope = 'access-portal:';
function configuredEmail(value) {
  return typeof value === 'string' && value.trim().length <= 254 &&
    /^[^\s,@]+@[^\s,@]+$/.test(value.trim()) ? value.trim().toLowerCase() : null;
}
function configuredEmailList(value) {
  if (typeof value !== 'string' || value.length > 1275) return null;
  const list = value.split(',').map(configuredEmail);
  return list.every(Boolean) && new Set(list).size === list.length ? list : null;
}
export function portalOwnerSessionKind(env, verifiedScope) {
  if (env?.REBUILD_MODE !== 'access-portal' || typeof verifiedScope !== 'string' ||
      !verifiedScope.startsWith(portalScope)) return null;
  const primary = configuredEmail(env.ACCESS_OWNER_EMAIL);
  if (!primary) return null;
  if (verifiedScope === portalScope + primary) return 'primary';
  const aliases = configuredEmailList(env.ACCESS_OWNER_ALIASES);
  const additional = configuredEmailList(env.ACCESS_ADDITIONAL_OWNERS);
  // Exactly five opted-in identities, one primary and four individually admitted
  // Access accounts. The two independent lists must agree; duplicates fail shut.
  if (!aliases || aliases.length !== 5 || !aliases.includes(primary) ||
      !additional || additional.length !== 4 || additional.includes(primary) ||
      !additional.every(email => aliases.includes(email))) return null;
  return additional.some(email => verifiedScope === portalScope + email) ? 'alias' : null;
}
export function portalOwnerProfileStorageScope(env, verifiedScope) {
  // Only preferences share the founder's row; ticket authorization/CSRF use the
  // original verified login scope, with no silent merging of approval history.
  return portalOwnerSessionKind(env, verifiedScope)
    ? portalScope + configuredEmail(env.ACCESS_OWNER_EMAIL) : verifiedScope;
}

export async function verifyRebuildAccess(request, env, ctx, fetchKeys = defaultFetchKeys, onVerified = () => {}) {
  const audience = env?.ACCESS_AUDIENCE;
  if (typeof audience !== 'string' || !audience) return false;
  const owner = typeof env?.ACCESS_OWNER_EMAIL === 'string' ? env.ACCESS_OWNER_EMAIL.trim().toLowerCase() : '';
  const emailKey = (email) => typeof email === 'string' && /^[^\s,@]+@[^\s,@]+$/.test(email.trim()) ? email.trim().toLowerCase() : null;
  const additional = (typeof env?.ACCESS_ADDITIONAL_OWNERS === 'string' ? env.ACCESS_ADDITIONAL_OWNERS.split(',') : []).map(emailKey).filter(Boolean);
  const owners = new Set([emailKey(owner), ...additional].filter(Boolean));
  const ownerMatches = (email) => !owner || (emailKey(email) !== null && owners.has(emailKey(email)));
  if (ctx?.access?.aud === audience) {
    try {
      const identity = typeof ctx.access.getIdentity === 'function' ? await ctx.access.getIdentity() : null;
      if (ownerMatches(identity?.email)) { onVerified('edge', emailKey(identity?.email)); return true; }
    } catch { /* use the separately verified assertion, if available */ }
  }
  const issuer = trustedIssuer(env?.ACCESS_ISSUER);
  const token = readAccessAssertion(request);
  if (!issuer || !token || token.length > maxTokenBytes) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const [header, payload, signature] = parts;
    const h = JSON.parse(decoder.decode(decode(header)));
    if (h?.alg !== 'RS256' || typeof h.kid !== 'string' || !h.kid || h.kid.length > 128 ||
        h.crit !== undefined || h.jku !== undefined || h.jwk !== undefined) return false;
    const p = JSON.parse(decoder.decode(decode(payload)));
    const now = Math.floor(Date.now() / 1000);
    if (!ownerMatches(p?.email) || p?.iss !== issuer || !(p?.aud === audience || (Array.isArray(p?.aud) && p.aud.includes(audience))) ||
        !Number.isSafeInteger(p.exp) || p.exp <= now ||
        (p.nbf !== undefined && (!Number.isSafeInteger(p.nbf) || p.nbf > now))) return false;
    const bytes = decode(signature);
    // Do not trust a successful response from an unexpected host, nor
    // substitute a stale key for a missing key in a valid live response.
    const live = await liveKeys(issuer, fetchKeys);
    if (live === undefined) return false;
    const keys = live ?? fallbackKeys(env, now);
    const source = live ? 'live' : 'fallback';
    const jwk = keys.find((k) => k?.kid === h.kid && k.kty === 'RSA' && (!k.alg || k.alg === 'RS256') &&
      (!k.use || k.use === 'sig') && typeof k.n === 'string' && typeof k.e === 'string');
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    const valid = await crypto.subtle.verify(algorithm, key, bytes, encoder.encode(header + '.' + payload));
    if (valid) onVerified(source, emailKey(p.email));
    return valid;
  } catch {
    return false;
  }
}
