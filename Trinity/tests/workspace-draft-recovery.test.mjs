import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import portal from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';

const env = { TRINITY_UNIFIED_CORE: 'true', ACCESS_AUDIENCE: 'fixture-aud', ACCESS_OWNER_EMAIL: 'owner@example.test' };
const ctx = { access: { aud: 'fixture-aud', getIdentity: async () => ({ email: 'owner@example.test' }) } };
const origin = 'https://auru.space';
const dispatch = (path, init) => serveProductionWorkspace(new Request(origin + path, init), env, ctx, portal);

async function browser(fetch) {
  function element(tag) {
    return {
      tag, value: '', events: {}, children: [], childElementCount: 0,
      set textContent(value) { this.text = value; this.children = []; },
      get textContent() { return this.text ?? ''; },
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, fn) { this.events[name] = fn; },
      setAttribute() {},
      focus() {},
      querySelector: () => element('button'),
    };
  }
  const elements = new Map();
  const document = {
    documentElement: { lang: 'en' },
    querySelector(selector) {
      if (selector === '#local-profile' || selector.startsWith('#voice')) return null;
      if (!elements.has(selector)) elements.set(selector, element(selector));
      return elements.get(selector);
    },
    querySelectorAll: () => [],
    createElement: element,
  };
  const asset = await dispatch('/assets/chat.js');
  assert.equal(asset.status, 200);
  vm.runInNewContext(await asset.text(), {
    document, fetch, location: new URL(origin + '/workspace'), URL, AbortController,
    setTimeout, clearTimeout,
  });
  const field = elements.get('#message');
  return {
    field,
    result: elements.get('#result'),
    submit(text) {
      field.value = text;
      elements.get('#chat').events.submit({ preventDefault() {} });
    },
  };
}

test('failed workspace request keeps a new draft and exposes the previous text without replay', async () => {
  let reject, requests = 0;
  const ui = await browser(url => {
    requests++;
    assert.equal(url.pathname, '/api/workspace/chat');
    return new Promise((_resolve, fail) => { reject = fail; });
  });
  ui.submit('Pôvodná správa');
  ui.field.value = 'Nová rozpracovaná správa';
  reject(new TypeError('offline'));
  await new Promise(setImmediate);
  assert.equal(ui.field.value, 'Nová rozpracovaná správa');
  assert.equal(requests, 1);
  const details = ui.result.children.find(node => node.tag === 'details');
  assert.ok(details, 'failed request text is still available');
  const draft = details.children.find(node => node.tag === 'textarea');
  assert.equal(draft.value, 'Pôvodná správa');
  assert.equal(draft.readOnly, true);
});

test('failed workspace request restores text directly if the composer is empty', async () => {
  const ui = await browser(async () => { throw new TypeError('offline'); });
  ui.submit('Pôvodná správa');
  await new Promise(setImmediate);
  assert.equal(ui.field.value, 'Pôvodná správa');
  assert.deepEqual(ui.result.children, []);
});

test('a successful workspace request does not reinsert the sent draft', async () => {
  const ui = await browser((url, init) => dispatch(url.pathname, {
    ...init, headers: { ...init.headers, origin },
  }));
  ui.submit('Koľko je 6 krát 7?');
  await new Promise(setImmediate);
  assert.match(ui.result.textContent, /42/);
  assert.equal(ui.field.value, '');
  assert.deepEqual(ui.result.children, []);
});

test('a successful HTTP status without a chat answer restores the draft without replay', async () => {
  for (const payload of [{ status: 'ok' }, { status: 'generated-text', text: '   ' }]) {
    let calls = 0;
    const ui = await browser(async () => {
      calls++;
      return Response.json(payload);
    });
    ui.submit('Moja rozpracovaná správa');
    await new Promise(setImmediate);
    assert.equal(ui.field.value, 'Moja rozpracovaná správa');
    assert.match(ui.result.textContent, /The response is unavailable/);
    assert.equal(calls, 1);
  }
});


test('specific model failure is displayed and the draft can be retried', async () => {
  const ui=await browser(async()=>Response.json({status:'chat-unavailable',reason:'inference-unavailable',actionReceipts:[]},{status:503}));
  ui.submit('Vysvetli kinematiku');
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.match(ui.result.textContent,/The model is unavailable/);
  assert.equal(ui.field.value,'Vysvetli kinematiku');
});
