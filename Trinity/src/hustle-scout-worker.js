import { z } from 'zod';
import { HttpError, readJSON } from './security.js';
import { prepareDirectoryBatch } from './hustle-agent-logic.js';

const categories = new Map([
  ['cafes', '["amenity"="cafe"]'],
  ['restaurants', '["amenity"="restaurant"]'],
  ['salons', '["shop"="hairdresser"]'],
  ['hotels', '["tourism"="hotel"]'],
  ['clinics', '["amenity"~"clinic|dentist|doctors"]'],
  ['fitness', '["leisure"="fitness_centre"]'],
  ['automotive', '["shop"~"car_repair|car"]'],
  ['offices', '["office"]'],
  ['shops', '["shop"~"clothes|electronics|furniture|bakery|florist|beauty"]']
]);

const NOMINATIM_CATEGORY_TERMS = Object.freeze({
  cafes: 'cafe',
  restaurants: 'restaurant',
  salons: 'hairdresser',
  hotels: 'hotel',
  clinics: 'clinic',
  fitness: 'fitness',
  automotive: 'car repair',
  offices: 'office',
  shops: 'shop'
});

const OVERPASS_MIRRORS = Object.freeze([
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
]);

const SCOUT_BUDGET_MS = 12500;
const MIRROR_ATTEMPT_MS = 2800;
const FALLBACK_ATTEMPT_MS = 3600;

const SCOUT_USER_AGENT = 'TrinityHustleScout/1.0 (https://auru.space)';

const searchSchema = z.object({
  category: z.enum(['cafes', 'restaurants', 'salons', 'hotels', 'clinics', 'fitness', 'automotive', 'offices', 'shops']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(100).max(10000),
  includeDetails: z.boolean().optional()
}).strict();

function cleanTag(value, maxLen = 160) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLen) : null;
}

function businessFromMap(element, includeDetails = false) {
  if (!['node', 'way', 'relation'].includes(element?.type) || !Number.isSafeInteger(element.id) || element.id <= 0) return null;
  const name = element.tags?.name;
  if (typeof name !== 'string' || name.trim().length < 2) return null;
  const website = cleanTag(element.tags.website || element.tags['contact:website'], 300);
  const base = {
    name: name.trim().slice(0, 120),
    websiteListed: Boolean(website),
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`
  };
  if (!includeDetails) return base;
  const email = cleanTag(element.tags.email || element.tags['contact:email'], 160);
  const phone = cleanTag(element.tags.phone || element.tags['contact:phone'], 60);
  const city = cleanTag(element.tags['addr:city'], 80);
  const street = cleanTag(element.tags['addr:street'], 120);
  const houseNumber = cleanTag(element.tags['addr:housenumber'], 24);
  return {
    ...base,
    website,
    email,
    phone,
    city,
    address: [street, houseNumber].filter(Boolean).join(' ') || null
  };
}

function businessFromNominatim(item, includeDetails = false) {
  const osmType = item?.osm_type;
  const osmId = Number(item?.osm_id);
  if (!['node', 'way', 'relation'].includes(osmType) || !Number.isSafeInteger(osmId) || osmId <= 0) return null;
  const rawName = cleanTag(item?.name, 120) || cleanTag(String(item?.display_name || '').split(',')[0], 120);
  if (!rawName || rawName.length < 2) return null;
  const tags = item?.extratags && typeof item.extratags === 'object' ? item.extratags : {};
  const addr = item?.address && typeof item.address === 'object' ? item.address : {};
  const website = cleanTag(tags.website || tags['contact:website'] || tags.url, 300);
  const base = {
    name: rawName,
    websiteListed: Boolean(website),
    sourceUrl: `https://www.openstreetmap.org/${osmType}/${osmId}`
  };
  if (!includeDetails) return base;
  const email = cleanTag(tags.email || tags['contact:email'], 160);
  const phone = cleanTag(tags.phone || tags['contact:phone'], 60);
  const city = cleanTag(addr.city || addr.town || addr.village || addr.municipality, 80);
  const street = cleanTag(addr.road || addr.pedestrian || addr.suburb, 120);
  const houseNumber = cleanTag(addr.house_number, 24);
  return {
    ...base,
    website,
    email,
    phone,
    city,
    address: [street, houseNumber].filter(Boolean).join(' ') || null
  };
}

export default {
  async fetch(request) {
    if (new URL(request.url).pathname === '/health' && request.method === 'GET') {
      return Response.json({ ok: true, service: 'trinity-hustle-scout', directory_verified: false });
    }
    if (new URL(request.url).pathname !== '/discover' || request.method !== 'POST') {
      return Response.json({ ok: false }, { status: 404 });
    }

    let input;
    try {
      input = await readJSON(request, 2000);
    } catch (error) {
      return Response.json({ ok: false, error: 'Invalid discovery request.' },
        { status: error instanceof HttpError ? error.status : 500 });
    }
    const parsed = searchSchema.safeParse(input);
    if (!parsed.success) return Response.json({ ok: false, error: 'Invalid area or category.' }, { status: 400 });

    const { category, latitude, longitude, radiusMeters, includeDetails = false } = parsed.data;
    const deadline = Date.now() + SCOUT_BUDGET_MS;
    const remaining = () => Math.max(0, deadline - Date.now());
    const query = `[out:json][timeout:3];nw(around:${radiusMeters},${latitude.toFixed(5)},${longitude.toFixed(5)})${categories.get(category)}["name"];out tags 25;`;

    for (const mirrorUrl of OVERPASS_MIRRORS) {
      if (!remaining()) break;
      try {
        const response = await fetch(mirrorUrl, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'User-Agent': SCOUT_USER_AGENT
          },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(Math.min(MIRROR_ATTEMPT_MS, remaining()))
        });
        if (!response.ok) continue;
        const result = await response.json().catch(() => null);
        if (!result || !Array.isArray(result.elements) || result.remark) continue;
        const batch = prepareDirectoryBatch(
          result.elements.slice(0, 25).map((element) => businessFromMap(element, includeDetails)),
          { includeDetails }
        );
        if (result.elements.length && !batch.businesses.length) continue;
        return Response.json({ ok: true, provider: mirrorUrl, ...batch });
      } catch {
        // Try next mirror
      }
    }

    // Fallback to OpenStreetMap Nominatim bounded viewbox search if Overpass mirrors are unavailable
    try {
      if (!remaining()) throw new Error('Scout time budget exhausted.');
      const term = NOMINATIM_CATEGORY_TERMS[category] || 'business';
      const latDelta = radiusMeters / 111320;
      const lonDelta = radiusMeters / (111320 * Math.max(0.2, Math.cos((latitude * Math.PI) / 180)));
      const minLon = Math.max(-180, longitude - lonDelta).toFixed(5);
      const maxLon = Math.min(180, longitude + lonDelta).toFixed(5);
      const minLat = Math.max(-90, latitude - latDelta).toFixed(5);
      const maxLat = Math.min(90, latitude + latDelta).toFixed(5);
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&bounded=1&viewbox=${minLon},${maxLat},${maxLon},${minLat}&q=${encodeURIComponent(term)}&limit=25`;
      const nomRes = await fetch(nomUrl, {
        headers: {
          Accept: 'application/json',
          'User-Agent': SCOUT_USER_AGENT
        },
        signal: AbortSignal.timeout(Math.min(FALLBACK_ATTEMPT_MS, remaining()))
      });
      if (nomRes.ok) {
        const items = await nomRes.json().catch(() => null);
        if (Array.isArray(items)) {
          const batch = prepareDirectoryBatch(
            items.slice(0, 25).map((item) => businessFromNominatim(item, includeDetails)),
            { includeDetails }
          );
          if (!items.length || batch.businesses.length) {
            return Response.json({ ok: true, provider: 'nominatim-bounded', ...batch });
          }
        }
      }
    } catch {
      // Fall through to honest 503
    }

    return Response.json({ ok: false, error: 'The business directory is temporarily unavailable.' }, { status: 503 });
  }
};
