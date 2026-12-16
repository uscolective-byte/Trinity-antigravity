import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStaticPage, handleWebBuilder } from '../src/rebuild-web-builder.mjs';

const origin = 'https://auru.dev';
const prefix = '/trinity-rebuild';
const path = prefix + '/web-builder';
const invoke = (opts, target = path) => {
  const url = new URL(target, origin);
  return handleWebBuilder(new Request(url, opts), url, prefix);
};
const post = (body, headers = {origin}) => invoke({method:'POST', headers, body});

test('scoped form provides an actual standalone HTML file with CSP and no live features', async () => {
  assert.equal(await invoke(undefined, '/web-builder'), null);
  const form = await invoke();
  assert.match(await form.text(), /action="\/trinity-rebuild\/web-builder"/);
  const response = await post(new URLSearchParams({title:'Moja stránka',description:'Prvá veta.\nDruhá veta.'}));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /^attachment; filename="trinity-web\.html"$/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const html = await response.text();
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<h1>Moja stránka<\/h1><p>Prvá veta\.<\/p><p>Druhá veta\.<\/p>/);
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /<(?:script|img|form|iframe|link)\b|\b(?:src|href)=/i);
});

test('injected markup is rendered as text in every output position', () => {
  const html = buildStaticPage('</title><script>x</script>', '<img src=x onerror=x> & "');
  assert.match(html, /&lt;\/title&gt;&lt;script&gt;x&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=x&gt; &amp; &quot;/);
  assert.doesNotMatch(html, /<(?:script|img)\b/i);
});

test('rejects alternate origins and methods, unexpected or duplicate fields, and oversized text', async () => {
  const brief = () => new URLSearchParams({title:'A',description:'B'});
  assert.equal((await post(brief(), {origin:'https://example.test'})).status,403);
  assert.equal((await post(brief(), {})).status,403);
  assert.equal((await invoke({method:'PATCH'})).status,405);
  assert.equal((await invoke(undefined,path+'?publish=1')).status,404);
  assert.equal((await post('title=A&description=B')).status,415);
  const extra = brief(); extra.append('send','yes');
  assert.equal((await post(extra)).status,400);
  const duplicate = new URLSearchParams({title:'A'}); duplicate.append('title','B');
  assert.equal((await post(duplicate)).status,400);
  const long = brief(); long.set('description','x'.repeat(2001));
  assert.equal((await post(long)).status,400);
  long.set('description','x'.repeat(21000));
  assert.equal((await post(long)).status,400);
});
