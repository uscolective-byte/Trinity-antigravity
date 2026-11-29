import { z } from 'zod';
import { HttpError, readJSON } from './security.js';

const categories = new Map([
  ['cafes', '["amenity"="cafe"]'],
  ['restaurants', '["amenity"="restaurant"]'],
  ['salons', '["shop"="hairdresser"]'],
  ['hotels', '["tourism"="hotel"]']
]);

const searchSchema = z.object({
  category: z.enum(['cafes', 'restaurants', 'salons', 'hotels']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(100).max(10000)
}).strict();

function businessFromMap(element) {
  if (!['node', 'way', 'relation'].includes(element?.type) || !Number.isSafeInteger(element.id) || element.id <= 0) return null;
  const name = element.tags?.name;
  if (typeof name !== 'string' || name.trim().length < 2) return null;
  const website = element.tags.website || element.tags['contact:website'];
  return {
    name: name.trim().slice(0, 120),
    websiteListed: typeof website === 'string' && website.trim().length > 0,
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`
  };
}

export default {
  async fetch(request) {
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

    const { category, latitude, longitude, radiusMeters } = parsed.data;
    const query = `[out:json][timeout:12];nwr(around:${radiusMeters},${latitude.toFixed(5)},${longitude.toFixed(5)})${categories.get(category)}["name"];out tags 25;`;
    try {
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error('Directory request failed.');
      const result = await response.json();
      if (!Array.isArray(result.elements) || result.remark) throw new Error('Directory returned incomplete data.');
      const businesses = result.elements.map(businessFromMap).filter(Boolean);
      businesses.sort((first, second) => Number(first.websiteListed) - Number(second.websiteListed));
      return Response.json({ ok: true, businesses });
    } catch {
      return Response.json({ ok: false, error: 'The business directory is temporarily unavailable.' }, { status: 503 });
    }
  }
};
