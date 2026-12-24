import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import portal from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import { serveClassicRecovery } from '../src/main-classic-recovery.mjs';

const code = await readFile(new URL('../public/assistant/chat.js.txt', import.meta.url), 'utf8');
const env = { TRINITY_UNIFIED_CORE: 'true', TRINITY_CLASSIC_HOME: 'true',
  TRINITY_CLASSIC_OWNER_PREVIEW: 'true', ACCESS_AUDIENCE: 'fixture', ACCESS_OWNER_EMAIL: 'owner@example.test' };
const ctx = { access: { aud: 'fixture', getIdentity: async () => ({ email: env.ACCESS_OWNER_EMAIL }) } };
const origin = 'https://auru.space';
const dispatch = (url, init) => serveClassicRecovery(
  new Request(origin + url, { ...init, headers: { ...init.headers, origin } }),
  env, ctx, {}, async () => ({ role: 'owner', email: env.ACCESS_OWNER_EMAIL }), () => true,
  async (_request, _env, _ctx, _fetch, found) => { found('edge', env.ACCESS_OWNER_EMAIL); return true; },
  req => serveProductionWorkspace(req, env, ctx, portal),
);

async function run(fetch) {
  function element() { return { value: '', style: {}, innerHTML: '', children: [], appendChild(el) { this.children.push(el); } }; }
  const input = element(), box = element();
  input.value = 'Koľko je 6 krát 7?';
  const controls = { 'omni-chat-input': input, 'omni-chat-messages': box, 'omni-chat-send': element() };
  const chat = code.split('// Omni-Dev Left-Hand Chat')[1].split('// Run a task supported')[0];
  const stream = code.match(/async function readChatStream\([\s\S]*?\n\}/)?.[0];
  assert.ok(stream, 'use the actual streaming response parser');
  vm.runInNewContext(stream + '\n' + chat, {
    $: key => controls[key], document: { createElement: element }, fetch, TextDecoder,
    formatMarkdown: text => text, session: '', language: 'sk', setInterval: () => 1, clearInterval: () => {},
  });
  await controls['omni-chat-send'].onclick();
  return { input, reply: box.children[1] };
}

test('Omni-Dev consumes the actual unified chat gateway stream without polling a job', async () => {
  const calls = [];
  const result = await run((url, init) => { calls.push(url); return dispatch(url, init); });
  assert.deepEqual(calls, ['/api/assistant/chat']);
  assert.match(result.reply.innerHTML, /42/);
  assert.equal(result.input.value, '');
});

test('Omni-Dev restores the message on failure and does not render server error as HTML', async () => {
  const result = await run(async () => Response.json({ error: '<example>' }, { status: 503 }));
  assert.equal(result.input.value, 'Koľko je 6 krát 7?');
  assert.equal(result.reply.children[0].textContent, 'Chyba: <example>');
  assert.doesNotMatch(result.reply.innerHTML, /<example>/);
});
