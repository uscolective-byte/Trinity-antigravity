import assert from 'node:assert/strict';
import test from 'node:test';
import hustle from '../src/hustle-worker.js';
import scout from '../src/hustle-scout-worker.js';

const search = (input) => new Request('https://hustle.internal/discover', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(input)
});

const input = { category: 'cafes', latitude: 48.1486, longitude: 17.1077, radiusMeters: 2000 };

test('Hustle routes a bounded directory query to Scout and returns only business evidence', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://overpass-api.de/api/interpreter');
    assert.match(options.body.get('data'), /around:2000,48\.14860,17\.10770/);
    return Response.json({ elements: [
      { type: 'node', id: 1, tags: { name: 'Cafe One', website: 'https://example.com' } },
      { type: 'way', id: 2, tags: { name: 'Cafe Two', phone: '555555' } }
    ] });
  });
  const bindings = { HUSTLE_SCOUT: { fetch: (url, init) => scout.fetch(new Request(url, init)) } };
  const result = await hustle.fetch(search(input), bindings);
  assert.equal(result.status, 200);
  assert.deepEqual((await result.json()).businesses, [
    { name: 'Cafe Two', websiteListed: false, sourceUrl: 'https://www.openstreetmap.org/way/2' },
    { name: 'Cafe One', websiteListed: true, sourceUrl: 'https://www.openstreetmap.org/node/1' }
  ]);
  assert.equal((await hustle.fetch(search({ ...input, radiusMeters: 20000 }), bindings)).status, 400);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('Scout reports provider failures and Hustle reports a missing binding', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }));
  assert.equal((await scout.fetch(search(input))).status, 503);
  assert.equal((await hustle.fetch(search(input), {})).status, 503);
});

test('Scout fails over across Overpass mirrors and falls back to Nominatim bounded viewbox when mirrors fail', async (t) => {
  const seenUrls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const sUrl = String(url);
    seenUrls.push(sUrl);
    if (sUrl === 'https://overpass-api.de/api/interpreter') {
      return new Response(null, { status: 504 });
    }
    if (sUrl === 'https://overpass.kumi.systems/api/interpreter') {
      return Response.json({
        elements: [{ type: 'node', id: 42, tags: { name: 'Mirror Cafe', 'addr:city': 'Bratislava' } }]
      });
    }
    return new Response(null, { status: 503 });
  });

  const mirrorRes = await scout.fetch(new Request('https://scout.internal/discover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, includeDetails: true })
  }));
  assert.equal(mirrorRes.status, 200);
  const mirrorBody = await mirrorRes.json();
  assert.equal(mirrorBody.provider, 'https://overpass.kumi.systems/api/interpreter');
  assert.equal(mirrorBody.businesses[0].name, 'Mirror Cafe');
  assert.equal(mirrorBody.businesses[0].city, 'Bratislava');
  assert.equal(seenUrls.length, 2);

  // Now fail all 3 Overpass mirrors and verify Nominatim fallback succeeds
  const nomUrls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const sUrl = String(url);
    nomUrls.push(sUrl);
    if (sUrl.startsWith('https://nominatim.openstreetmap.org/search')) {
      return Response.json([
        {
          osm_type: 'node',
          osm_id: 909,
          name: 'Nominatim Espresso',
          extratags: { email: 'hi@espresso.sk', phone: '+421900222333' },
          address: { city: 'Bratislava', road: 'Obchodná', house_number: '5' }
        }
      ]);
    }
    return new Response(null, { status: 503 });
  });

  const nomRes = await scout.fetch(new Request('https://scout.internal/discover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, includeDetails: true })
  }));
  assert.equal(nomRes.status, 200);
  const nomBody = await nomRes.json();
  assert.equal(nomBody.provider, 'nominatim-bounded');
  assert.deepEqual(nomBody.businesses, [
    {
      name: 'Nominatim Espresso',
      websiteListed: false,
      sourceUrl: 'https://www.openstreetmap.org/node/909',
      website: null,
      email: 'hi@espresso.sk',
      phone: '+421900222333',
      city: 'Bratislava',
      address: 'Obchodná 5'
    }
  ]);
  assert.equal(nomUrls.length, 4);
});

test('Hustle validates Scout evidence and strips unrequested contact details', async () => {
  const binding = {
    HUSTLE_SCOUT: { fetch: async () => Response.json({
      ok: true, provider: 'untrusted provider label', businesses: [
        { name: 'Cafe Fixture', websiteListed: false, email: 'private@example.test', phone: '12345',
          sourceUrl: 'https://www.openstreetmap.org/node/7' },
        { name: 'Unattributed Fixture', websiteListed: false, sourceUrl: 'https://directory.example/7' }
      ], evidence: { website_status_verified: true }
    }) }
  };
  const response = await hustle.fetch(search(input), binding);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.provider, 'unreported');
  assert.equal(result.evidence.website_status_verified, false);
  assert.equal(result.evidence.rejected_records, 1);
  assert.deepEqual(result.businesses, [{
    name: 'Cafe Fixture', websiteListed: false, sourceUrl: 'https://www.openstreetmap.org/node/7'
  }]);
});

test('Hustle does not report a malformed Scout batch as an empty successful search', async () => {
  const binding = {
    HUSTLE_SCOUT: { fetch: async () => Response.json({
      ok: true, businesses: [{ name: 'Bad fixture', websiteListed: false, sourceUrl: 'https://not-osm.example' }]
    }) }
  };
  assert.equal((await hustle.fetch(search(input), binding)).status, 503);
});

test('Scout falls back when a provider returns only invalid records', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === 'https://overpass-api.de/api/interpreter') return Response.json({ elements: [{ id: 8 }] });
    return Response.json({ elements: [{ type: 'node', id: 8, tags: { name: 'Fixture Cafe' } }] });
  });
  const result = await scout.fetch(search(input));
  assert.equal(result.status, 200);
  assert.equal(fetchMock.mock.callCount(), 2);
  assert.equal((await result.json()).businesses[0].name, 'Fixture Cafe');
});
