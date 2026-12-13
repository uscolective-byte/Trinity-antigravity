import { HttpError, readJSON } from './security.js';

const noStore = { 'Cache-Control': 'no-store' };
const unavailable = () => new HttpError(503, 'Hustle pilot is unavailable or its receipt could not be verified.');
const requiredEvents = ['scout.completed', 'product.drafted', 'comms.drafted'];

export async function handleHustlePilot(request, env, user, limit) {
  const binding = env.HUSTLE_OS;
  if (env.TRINITY_ENV !== 'staging' || typeof binding?.fetch !== 'function') {
    throw new HttpError(404, 'Hustle pilot is not enabled here.');
  }
  if (user?.role !== 'owner') throw new HttpError(403, 'Owner access is required.');
  if (request.method === 'GET') return Response.json({ available: true }, { headers: noStore });
  if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    throw new HttpError(403, 'A same-origin browser request is required.');
  }
  const input = await readJSON(request, 512);
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !['latitude', 'longitude', 'radiusMeters'].includes(key)) ||
      !Number.isFinite(input.latitude) || Math.abs(input.latitude) > 90 ||
      !Number.isFinite(input.longitude) || Math.abs(input.longitude) > 180 ||
      !Number.isInteger(input.radiusMeters) || input.radiusMeters < 100 || input.radiusMeters > 10000) {
    throw new HttpError(400, 'Enter valid coordinates and a radius from 100 to 10000 meters.');
  }
  await limit(env, `hustle-os-pilot:${user.id}`, 3, 300);
  const job = `stg-${crypto.randomUUID()}`;
  let result;
  try {
    const response = await binding.fetch('https://hustle-os.internal/jobs/pilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(24000),
      body: JSON.stringify({ ...input, job, category: 'automotive' })
    });
    if (!response.ok) throw unavailable();
    result = await response.json();
  } catch {
    throw unavailable();
  }
  const count = result?.discovery?.count;
  if (result?.ok !== true || result.job !== job || !Number.isInteger(count) || count < 0 || count > 25 ||
      result.product?.status !== 'draft' || result.communications?.sent !== false ||
      result.communications?.dispatch_enabled !== false || !Array.isArray(result.events) ||
      !requiredEvents.every(kind => result.events.some(event => event?.kind === kind)) ||
      !result.events.some(event => event?.kind === 'scout.completed' && event.units === count)) {
    throw unavailable();
  }
  return Response.json({ ...result, sent: false }, { headers: noStore });
}

export async function handleHustleOsStatus(request, env, user, limit) {
  if (user?.role !== 'owner') throw new HttpError(403, 'Owner access is required.');
  if (request.method !== 'GET') throw new HttpError(405, 'Method not allowed.');
  const binding = env.HUSTLE_OS;
  if (typeof binding?.fetch !== 'function') {
    return Response.json({available:false,state:'not_configured'}, {status:503,headers:noStore});
  }
  await limit(env, `hustle-os-status:${user.id}`, 10, 300);
  try {
    const response = await binding.fetch('https://hustle-os.internal/catalog', {
      method:'GET', redirect:'manual', signal:AbortSignal.timeout(5000)
    });
    if (!response.ok) throw unavailable();
    const data = await response.json();
    if (data?.ok !== true || !Array.isArray(data.products) || data.products.length > 20) throw unavailable();
    return Response.json({available:true,state:'catalog_verified',product_count:data.products.length}, {headers:noStore});
  } catch {
    return Response.json({available:false,state:'unverified'}, {status:503,headers:noStore});
  }
}
