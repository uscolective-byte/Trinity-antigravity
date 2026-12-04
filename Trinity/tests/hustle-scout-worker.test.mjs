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
