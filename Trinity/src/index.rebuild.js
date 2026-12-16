import { readRebuildBridgeStatus } from './rebuild-bridge-status.js';
import { verifyRebuildAccess } from './rebuild-access.js';
import core from '../../packages/trinity-v2/src/workers/core-v2-candidate.mjs';
import { foundation, getLesson, lessonIds } from '../../packages/trinity-v2/src/lib/foundation.mjs';

const stagingHost = 'auru.dev';
const portalHost = 'auru.space';
const stagingPrefix = '/trinity-rebuild';
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const headers = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
const json = (body, status = 200, extra) => Response.json(body, { status, headers: { ...headers, ...extra } });
const method = (allowed) => json({ error: 'method-not-allowed' }, 405, { allow: allowed });
const htmlEscape = (s) => s.replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const html = (content) => new Response(
  '<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Trinity · nový začiatok</title><main>' + content + '</main></html>',
  { headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } },
);
const staticChat = [
  "const form = document.querySelector('#chat');",
  "const field = document.querySelector('#message');",
  "const result = document.querySelector('#result');",
  "const clear = document.querySelector('#clear-chat');",
  "const history = [];",
  "clear.addEventListener('click', () => { history.length = 0; field.value = ''; result.textContent = ''; });",
  "form.addEventListener('submit', async (event) => {",
  "  event.preventDefault();",
  "  const button = form.querySelector('button');",
  "  button.disabled = true; clear.disabled = true;",
  "  const message = field.value;",
  "  const recent = [...history];",
  "  const payload = () => JSON.stringify(recent.length ? { message, history: recent } : { message });",
  "  while (recent.length && new TextEncoder().encode(payload()).length > 15000) recent.shift();",
  "  result.textContent = 'Čakám na odpoveď…';",
  "  try {",
  "    const res = await fetch(new URL('api/chat', location.href), {",
  "      method: 'POST', headers: { 'content-type': 'application/json' },",
  "      body: payload()",
  "    });",
  "    const reply = await res.json();",
  "    result.textContent = res.ok && reply.status === 'generated-text'",
  "      ? reply.text : reply.status === 'blocked-action-claim'",
  "        ? 'Nič som neodoslala ani nezmenila. Tento chat nemá nástroje na vykonávanie akcií.'",
  "        : 'Odpoveď nie je dostupná alebo ju nebolo možné bezpečne zobraziť.';",
  "    if (res.ok && reply.status === 'generated-text') {",
  "      history.push({ user: message.trim().slice(0,800), assistant: reply.text.slice(0,800) });",
  "      if (history.length > 3) history.shift();",
  "    }",
  "  } catch { result.textContent = 'Služba neodpovedala.'; }",
  "  finally { button.disabled = false; clear.disabled = false; }",
  "});",
].join('\n');
const home = (prefix, mode) => html(
  '<h1>Trinity · nový začiatok</h1><p>' + (mode === 'access-portal'
    ? 'Hlavný portál novej Trinity. Zatiaľ je dostupný rozhovor a tréning.'
    : prefix ? 'Chránený tréning bez starej pamäte.' : 'Lokálny tréning bez starej pamäte.') + ' Nástroje sa tu nespúšťajú.</p>' +
  '<h2>Štyri úvodné lekcie</h2><ul>' +
  lessonIds.map((id) => '<li><a href="' + prefix + '/learn/' + id + '">' + htmlEscape(getLesson(id).title) + '</a></li>').join('') +
  '</ul><p><a href="' + prefix + '/api/capabilities">Katalóg nástrojov</a> · <a href="' +
  prefix + '/bridge-status">Stav PC Bridge</a></p>' +
  '<h2>Rozhovor</h2><p>Kontext posledných troch výmen zostáva iba v tejto karte.</p><form id="chat"><label for="message">Správa</label><br><textarea id="message" rows="4" cols="44" required maxlength="4000"></textarea><br><button type="submit">Odoslať</button><button type="button" id="clear-chat">Vymazať kontext</button></form><p id="result" aria-live="polite"></p><script src="' + prefix + '/assets/chat.js" defer></script>',
);

const bridgeLabels = {
  'not-configured': 'Zdroj stavu nie je pripojený. Neviem, či je PC online.',
  'unverified': 'Stav sa nepodarilo overiť. Neviem, či je PC online.',
  'no-signal': 'Zdroj nehlási žiadny signál.',
  'stale-signal': 'Posledný signál je starý. Nepotvrdzuje, že je PC teraz online.',
  'recent-signal': 'Zdroj hlási čerstvý signál. To nie je potvrdenie ovládania PC.',
};

function coreRequest(input, env) {
  return core.fetch(new Request('https://core.internal/internal/core-v2/request', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input),
  }), env);
}

async function chat(request, url, env) {
  if (request.headers.get('origin') !== url.origin) return json({ error: 'origin-not-allowed' }, 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'unsupported-content-type' }, 415);
  }
  const reader = request.body?.getReader();
  if (!reader) return json({ error: 'invalid-message' }, 400);
  let input;
  try {
    let count = 0;
    let raw = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > 16_384) {
        reader.cancel().catch(() => {});
        return json({ error: 'body-too-large' }, 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    input = JSON.parse(raw + decoder.decode());
  } catch {
    reader.cancel().catch(() => {});
    return json({ error: 'invalid-message' }, 400);
  } finally { reader.releaseLock(); }
  if (!input || typeof input !== 'object' || Object.keys(input).some((key) => key !== 'message' && key !== 'history') || typeof input.message !== 'string') {
    return json({ error: 'invalid-message' }, 400);
  }
  return coreRequest({ kind: 'chat', message: input.message, ...(Object.hasOwn(input, 'history') ? { history: input.history } : {}) }, env);
}

async function hustleTrainingExercise(env, prefix) {
  const back = '<a href="' + prefix + '/learn/hustle">Späť na lekciu</a>';
  try {
    const binding = env?.HUSTLE_TRAINING_DRAFT;
    if (typeof binding?.fetch !== 'function') throw Error('missing-binding');
    const req = new Request('https://hustle-draft.internal/internal/training/miniweb', {
      signal: AbortSignal.timeout(2500),
    });
    const res = await binding.fetch(req);
    if (!res.ok) throw Error('service-unavailable');
    const data = await res.json();
    const keys = ['kind', 'service', 'fields', 'days', 'actionReceipts'];
    const validList = (value, size) => Array.isArray(value) && value.length === size &&
      value.every((part) => typeof part === 'string' && part.length > 0 && part.length <= 60);
    if (!data || Object.keys(data).length !== keys.length || !keys.every(key => Object.hasOwn(data, key)) ||
        data.kind !== 'hustle-training-draft-v1' || typeof data.service !== 'string' ||
        !data.service || data.service.length > 80 || !validList(data.fields, 3) || !validList(data.days, 2) ||
        !Array.isArray(data.actionReceipts) || data.actionReceipts.length !== 0) throw Error('invalid-draft');
    return html(back + '<h1>Hustle: cvičný návrh miniwebu</h1><ul><li>Služba: ' +
      htmlEscape(data.service) + '</li><li>Polia formulára: ' +
      htmlEscape(data.fields.join(', ')) + '</li><li>Dni dopytov: ' +
      htmlEscape(data.days.join(', ')) + '</li></ul><p>Fiktívny návrh. Nič nebolo odoslané ani spoplatnené.</p>');
  } catch {
    return json({ error: 'hustle-training-unavailable' }, 503);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let prefix = '';
    if (env?.REBUILD_MODE === 'access-training') {
      if (url.protocol !== 'https:' || url.hostname !== stagingHost ||
          !url.pathname.startsWith(stagingPrefix + '/')) {
        return json({ error: 'not-found' }, 404);
      }
      // A route may omit ctx.access; in that case verify the signed Access assertion.
      if (!await verifyRebuildAccess(request, env, ctx)) {
        return json({ error: 'access-required' }, 403);
      }
      prefix = stagingPrefix;
    } else if (env?.REBUILD_MODE === 'access-portal') {
      if (url.protocol !== 'https:' || url.hostname !== portalHost) return json({ error: 'not-found' }, 404);
      if (typeof env.ACCESS_OWNER_EMAIL !== 'string' || !env.ACCESS_OWNER_EMAIL.trim() ||
          !await verifyRebuildAccess(request, env, ctx)) return json({ error: 'access-required' }, 403);
    } else if (env?.REBUILD_MODE !== 'local-training' || !loopback.has(url.hostname)) {
      return json({ error: 'not-found' }, 404);
    }
    const path = url.pathname.slice(prefix.length);
    switch (path) {
      case '/':
        return request.method === 'GET' ? home(prefix, env.REBUILD_MODE) : method('GET');
      case '/assets/chat.js':
        return request.method === 'GET' ? new Response(staticChat, {
          headers: { ...headers, 'content-type': 'application/javascript; charset=utf-8' },
        }) : method('GET');
      case '/health':
        return request.method === 'GET'
          ? json({ status: 'ok', component: foundation.name, mode: foundation.mode, executionAvailable: false })
          : method('GET');
      case '/api/capabilities':
        return request.method === 'GET' ? coreRequest({ kind: 'foundation' }, env) : method('GET');
      case '/bridge-status':
      case '/api/bridge/status': {
        if (request.method !== 'GET') return method('GET');
        // The authenticated route calls one fixed, read-only RPC, if configured.
        const state = await readRebuildBridgeStatus(env?.PC_BRIDGE_V3_SUMMARY);
        if (path === '/api/bridge/status') return json(state);
        return html('<a href="' + prefix + '/">Späť</a><h1>Stav PC Bridge</h1><p>' +
          htmlEscape(bridgeLabels[state.status]) + '</p>' +
          (state.observedAt ? '<p>Posledný signál (UTC): ' + htmlEscape(state.observedAt) + '</p>' : '') +
          '<p>Vzdialené ovládanie je vypnuté.</p>');
      }
      case '/api/chat':
        return request.method === 'POST' ? chat(request, url, env) : method('POST');
      default: {
        const match = /^\/learn\/([a-z]+)$/.exec(path);
        const lesson = match && getLesson(match[1]);
        if (!lesson) return json({ error: 'not-found' }, 404);
        if (request.method !== 'GET') return method('GET');
        const canTrainHustle = match[1] === 'hustle' && env.REBUILD_MODE === 'access-training';
        if (canTrainHustle && url.search === '?exercise=miniweb') return hustleTrainingExercise(env, prefix);
        return html('<a href="' + prefix + '/">Späť</a><h1>' + htmlEscape(lesson.title) + '</h1><p>' + htmlEscape(lesson.text) + '</p>' +
          (canTrainHustle ? '<p><a href="' + prefix + '/learn/hustle?exercise=miniweb">Spustiť cvičný návrh miniwebu</a></p>' : ''));
      }
    }
  },
};
