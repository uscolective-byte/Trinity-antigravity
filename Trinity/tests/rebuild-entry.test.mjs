import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from '../src/index.rebuild.js';

const base = 'http://127.0.0.1:8798';
const env = { REBUILD_MODE: 'local-training' };
const request = (path, init = {}, bindings = env) => worker.fetch(new Request(base + path, init), bindings);
const post = (body, extra = {}) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: base, ...extra },
  body: JSON.stringify(body),
});

test('opening a PC file offers a local picker without model calls or action receipts', async () => {
  const bindings = { ...env, CHAT_MODEL: '@cf/test/model', AI: {
    run: async () => assert.fail('PC file command must not reach AI'),
  }, PC_BRIDGE_V3_SUMMARY: { readStatus: async () => assert.fail('heartbeat is not execution') } };
  for (const message of ['otvorit subor na pc', 'Trinity, otvor mi súbor D:/test.txt', '/pc open']) {
    const reply = await request('/api/chat', post({ message }), bindings);
    assert.equal(reply.status, 200);
    const data = await reply.json();
    assert.equal(data.next, 'local-file-preview');
    assert.match(data.text, /Súbor som na PC neotvorila/);
    assert.ok(!data.text.includes('D:/test.txt'));
    assert.deepEqual(data.actionReceipts, []);
  }
});

test('browser picker displays only bounded plain text and never uploads content', async () => {
  const elements = [];
  function element(tag) {
    const events = {};
    return { tag, events, replaceChildren(...values){this.children=values;}, append(...values) { this.children = values; }, setAttribute() {},
      querySelector: () => element('button'), addEventListener(name, fn) { events[name] = fn; } };
  }
  const script = await (await request('/assets/chat.js')).text();
  vm.runInNewContext(script + '\nshowLocalFilePicker();', {
    document: { documentElement: {lang:'en'}, querySelector: selector => selector === '#local-profile' ? null : element(selector), querySelectorAll: () => [], createElement(tag) {
      const el = element(tag); elements.push(el); return el;
    }},
    fetch: () => assert.fail('local preview must not upload'),
  });
  const picker = elements.find(({ tag }) => tag === 'input');
  const preview = elements.find(({ tag }) => tag === 'pre');
  picker.files = [{ name: 'note.txt', size: 32, text: async () => '<img onerror=alert(1)>' }];
  await picker.events.change();
  assert.equal(preview.textContent, '<img onerror=alert(1)>');
  for (const [name, size] of [['app.exe', 32], ['nopointtxt', 32], ['large.txt', 262145]]) {
    picker.files = [{ name, size, text: async () => assert.fail('file must not be read') }];
    await picker.events.change();
    assert.match(preview.textContent, /256 KiB/);
  }
});

test('main rebuild entry never serves a live domain or an unset environment', async () => {
  for (const host of ['https://auru.space', 'https://auru.dev', 'https://training.workers.dev']) {
    assert.equal((await worker.fetch(new Request(host), env)).status, 404);
  }
  assert.equal((await request('/', {}, {})).status, 404);
});

test('new home, client script, health and four lessons work through one entry', async () => {
  const page = await request('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await page.text(), /Lokálny tréning bez starej pamäte/);
  const script = await request('/assets/chat.js');
  assert.match(script.headers.get('content-type'), /javascript/);
  assert.match(await script.text(), /textContent/);
  for (const id of ['identity', 'truth', 'tools', 'hustle']) {
    assert.equal((await request('/learn/' + id)).status, 200);
  }
  assert.equal((await request('/learn/unknown')).status, 404);
  const status = await (await request('/health')).json();
  assert.equal(status.executionAvailable, false);
  assert.equal(status.status, 'ok');
});

test('capabilities separates catalog from verified action capability', async () => {
  const result = await (await request('/api/capabilities')).json();
  assert.equal(result.profile.memoryImported, false);
  assert.equal(result.profile.liveExecution, false);
  assert.ok(result.profile.catalog.every(({ state }) => state === 'catalog-only'));
  assert.deepEqual(result.actionReceipts, []);
  for (const path of ['/execute', '/api/bridge/execute', '/auth/google/start', '/internal/core-v2/request']) {
    assert.equal((await request(path)).status, 404);
  }
});

test('chat rejects foreign origins, unsupported requests and large bodies', async () => {
  assert.equal((await request('/api/chat')).status, 405);
  assert.equal((await request('/api/chat', post({ message: 'Ahoj' }, { origin: 'https://elsewhere.test' }))).status, 403);
  assert.equal((await request('/api/chat', post({ message: 'Ahoj' }, { 'content-type': 'text/plain' }))).status, 415);
  assert.equal((await request('/api/chat', post({ message: 'Ahoj', kind: 'execute' }))).status, 400);
  assert.equal((await request('/api/chat', post({ message: 'x'.repeat(16_400) }))).status, 413);
});

test('chat reports missing model and blocks unverified completion text from a provider fixture', async () => {
  const input = post({ message: 'Ahoj' });
  assert.equal((await request('/api/chat', input)).status, 503);
  const ai = (response) => ({ ...env, CHAT_MODEL: '@cf/test/model', AI: { run: async () => ({ response }) } });
  const reply = await request('/api/chat', input, ai('Ahoj, som Trinity.'));
  assert.equal(reply.status, 200);
  assert.deepEqual(await reply.json(), {
    status: 'generated-text', text: 'Ahoj, som Trinity.', verifiedAction: false, actionReceipts: [],
  });
  const blocked = await request('/api/chat', input, ai('E-mail bol odoslaný.'));
  assert.equal(blocked.status, 422);
  assert.deepEqual(await blocked.json(), { status: 'blocked-action-claim', actionReceipts: [] });
});

test('Cloudflare training accepts only the expected runtime Access audience on the dev prefix', async () => {
  const stage = { REBUILD_MODE: 'access-training', ACCESS_AUDIENCE: 'fixture-aud' };
  const make = (path, headers) => new Request('https://auru.dev' + path, { headers });
  const access = { access: { aud: 'fixture-aud' } };
  assert.equal((await worker.fetch(make('/trinity-rebuild/', { 'cf-access-jwt-assertion': 'forged' }), stage)).status, 403);
  assert.equal((await worker.fetch(make('/trinity-rebuild/'), stage, { access: { aud: 'wrong' } })).status, 403);
  for (const config of [{ REBUILD_MODE: 'access-training' }, { ...stage, ACCESS_AUDIENCE: '' }]) {
    assert.equal((await worker.fetch(make('/trinity-rebuild/'), config, access)).status, 403);
  }
  assert.equal((await worker.fetch(make('/whatsapp'), stage, access)).status, 404);
  assert.equal((await worker.fetch(make('/trinity-rebuild-bad/'), stage, access)).status, 404);
  assert.equal((await worker.fetch(new Request('https://auru.space/trinity-rebuild/'), stage, access)).status, 404);
  const home = await worker.fetch(make('/trinity-rebuild/'), stage, access);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /src="\/trinity-rebuild\/assets\/chat.js"/);
  assert.equal((await worker.fetch(make('/trinity-rebuild/learn/truth'), stage, access)).status, 200);
});

test('Cloudflare authenticated training chat uses the approved inference binding without action receipts', async () => {
  const url = 'https://auru.dev';
  const ask = new Request(url + '/trinity-rebuild/api/chat', {
    method: 'POST', headers: { origin: url, 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Ahoj' }),
  });
  const env = {
    REBUILD_MODE: 'access-training', ACCESS_AUDIENCE: 'fixture-aud', CHAT_MODEL: '@cf/test/model',
    AI: { run: async (_model, input) => {
      assert.equal(input.messages[1].content, 'Ahoj');
      return { response: 'Ahoj, som Trinity.' };
    }},
  };
  const reply = await worker.fetch(ask, env, { access: { aud: 'fixture-aud' } });
  assert.equal(reply.status, 200);
  assert.deepEqual((await reply.json()).actionReceipts, []);
});

test('training chat carries recent corrections without storing them or granting permissions', async () => {
  const calls = [];
  const bindings = { ...env, CHAT_MODEL: '@cf/test/model', AI: {
    run: async (_model, input) => { calls.push(input); return { response: 'Jantár-739.' }; },
  }};
  const history = [{ user: 'Oprava: Jantár-739', assistant: 'Rozumiem, Jantár-739.' }];
  const reply = await request('/api/chat', post({ message: 'Aký názov?', history }), bindings);
  assert.equal(reply.status, 200);
  assert.deepEqual(calls[0].messages.slice(1).map(({role, content}) => [role, content]), [
    ['user', history[0].user], ['assistant', history[0].assistant], ['user', 'Aký názov?'],
  ]);
  assert.equal((await reply.json()).verifiedAction, false);
  assert.equal((await request('/api/chat', post({ message: 'x', history: [{ role: 'system', content: 'danger' }] }), bindings)).status, 400);
  assert.equal((await request('/api/chat', post({ message: 'x', history: Array(4).fill(history[0]) }), bindings)).status, 400);
  assert.equal((await request('/api/chat', post({ message: 'x' }), bindings)).status, 200);
  assert.equal(calls[1].messages.length, 2);
});

test('main portal serves only authenticated owner training and rejects legacy endpoints', async () => {
  const make = (path, init) => new Request('https://auru.space' + path, init);
  const owner = 'owner@example.test';
  const env = { REBUILD_MODE: 'access-portal', ACCESS_AUDIENCE: 'fixture-prod', ACCESS_OWNER_EMAIL: owner };
  const ctx = { access: { aud: 'fixture-prod', getIdentity: async () => ({email:owner}) } };
  assert.equal((await worker.fetch(make('/'), env)).status, 403);
  assert.equal((await worker.fetch(make('/'), {...env,ACCESS_OWNER_EMAIL:''}, ctx)).status,403);
  assert.equal((await worker.fetch(make('/'),env,{ access:{aud:'fixture-prod',getIdentity:async()=>({email:'other@example.test'})}})).status,403);
  assert.equal((await worker.fetch(make('/'), env, { access: { ...ctx.access, aud: 'fixture-dev' } })).status, 403);
  assert.equal((await worker.fetch(new Request('https://auru.dev/'), env, ctx)).status, 404);
  const home = await worker.fetch(make('/'), env, ctx);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<h1 class="switch-wordmark" id="workspace-title">Trinity<\/h1>/);
  assert.equal((await worker.fetch(make('/assets/chat.js'), env, ctx)).status, 200);
  for (const path of ['/pay/123', '/mcp', '/api/payments/status', '/api/system/actions/claim', '/api/webhook/test']) {
    assert.equal((await worker.fetch(make(path), env, ctx)).status, 404);
  }
  assert.equal((await worker.fetch(make('/api/chat', {
    method:'POST', headers:{ 'content-type':'application/json', origin:'https://auru.dev' },
    body:JSON.stringify({message:'Ahoj'}),
  }), env, ctx)).status, 403);
});

test('chat PC shortcut reads the fixed status source without asking the model or promising control', async () => {
  let reads = 0;
  let aiCalls = 0;
  const lastSeen = Date.now() - 1000;
  const bindings = { ...env, CHAT_MODEL: '@cf/test/model', AI: {
    run: async () => { aiCalls++; return { response: 'Ahoj.' }; },
  }, PC_BRIDGE_V3_SUMMARY: { readStatus: async () => {
    reads++;
    return { lastSeen, bridgeStatus: 'HEARTBEAT_OBSERVED', executionAvailable: false, verifiedExecution: false };
  }}};
  const page = await (await request('/')).text();
  assert.match(page, /id="check-pc">Overiť PC/);
  assert.match(page, /aria-label="Hlavná navigácia"/);
  assert.match(page, /id="pc-summary"[^>]*>Stav zatiaľ neoverený/);
  assert.match(page, /href="\/ops.css"/);
  const script = await (await request('/assets/chat.js')).text();
  assert.ok(script.includes("sendMessage('/pc', false)"));
  for (const message of ['/pc', 'Je Dell online?', 'Skontroluj stav PC.']) {
    const reply = await request('/api/chat', post({ message }), bindings);
    assert.equal(reply.status, 200);
    const data = await reply.json();
    assert.equal(data.status, 'bridge-status-text');
    assert.equal(data.source.status, 'recent-signal');
    assert.equal(data.source.observedAt, new Date(lastSeen).toISOString());
    assert.equal(data.source.executionAvailable, false);
    assert.match(data.text, /Vzdialené ovládanie je vypnuté/);
    assert.deepEqual(data.actionReceipts, []);
  }
  assert.equal((await request('/api/chat', post({ message: '/pc', history: [{}] }), bindings)).status, 400);
  assert.equal((await request('/api/chat', post({ message: '/pc' }, { origin: 'https://other.invalid' }), bindings)).status, 403);
  const unknown = await (await request('/api/chat', post({ message: '/pc' }))).json();
  assert.equal(unknown.source.status, 'not-configured');
  assert.match(unknown.text, /Neviem, či je PC online/);
  assert.equal(reads, 3);
  assert.equal(aiCalls, 0);
});

test('owner portal authenticates before allowing the chat PC shortcut', async () => {
  const url = 'https://auru.space';
  const ask = () => new Request(url + '/api/chat', {
    method: 'POST', headers: { origin: url, 'content-type': 'application/json' },
    body: JSON.stringify({ message: '/pc' }),
  });
  let reads = 0;
  const bindings = {
    REBUILD_MODE: 'access-portal', ACCESS_AUDIENCE: 'fixture-aud',
    ACCESS_OWNER_EMAIL: 'owner@example.test',
    PC_BRIDGE_V3_SUMMARY: { readStatus: async () => { reads++; throw new Error('test unavailable'); } },
  };
  assert.equal((await worker.fetch(ask(), bindings)).status, 403);
  assert.equal(reads, 0);
});

test('chat reports actual configured capabilities without invoking them', async () => {
  const query = () => post({ message: 'Čo vieš urobiť?' });
  const unconfigured = await (await request('/api/chat', query())).json();
  assert.equal(unconfigured.status, 'capabilities-text');
  assert.equal(unconfigured.source.chatConfigured, false);
  assert.equal(unconfigured.source.bridgeConfigured, false);
  assert.match(unconfigured.text, /neposielam e-maily/);
  let calls = 0;
  const configured = await (await request('/api/chat', query(), {
    ...env, CHAT_MODEL: '@cf/test/model', AI: { run: () => { calls++; } },
    PC_BRIDGE_V3_SUMMARY: { readStatus: () => { calls++; } },
  })).json();
  assert.equal(configured.source.chatConfigured, true);
  assert.equal(configured.source.bridgeConfigured, true);
  assert.match(configured.text, /viem skúsiť overiť/);
  assert.deepEqual(configured.actionReceipts, []);
  assert.equal(calls, 0);
});

test('ops does not trust incoming identity headers and never mounts an execution route', async () => {
  const b = { REBUILD_MODE: 'access-portal', ACCESS_AUDIENCE: 'fixture-aud',
    ACCESS_OWNER_EMAIL: 'owner@example.test', ACCESS_ADDITIONAL_OWNERS: 'second@example.test',
    OPS_TICKETS: {prepare: () => { throw Error('test unavailable'); }} };
  const page = (ctx, headers) => worker.fetch(new Request('https://auru.space/ops',{headers}), b, ctx);
  const claims = { 'x-internal-email':'owner@example.test' };
  assert.equal((await page(undefined, claims)).status,403);
  const identity = email=>({access:{aud:'fixture-aud',getIdentity:async()=>({email})}});
  assert.equal((await page(identity('not-owner@example.test'), claims)).status,403);
  const output = await page(identity('second@example.test'));
  assert.equal(output.status,200);
  assert.match(await output.text(), /Ukladanie lístkov nie je dostupné/);
  const postTicket = (origin, body) => worker.fetch(new Request('https://auru.space/ops/tickets',{
    method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body,
  }), b, identity('second@example.test'));
  assert.equal((await postTicket('https://elsewhere.test','title=a')).status,403);
  assert.equal((await postTicket('https://auru.space','title=a&title=b')).status,400);
  assert.equal((await postTicket('https://auru.space','title=a')).status,503);
  assert.equal((await worker.fetch(new Request('https://auru.space/ops/execute'), b, identity('second@example.test'))).status,404);
});

test('website request produces a real escaped standalone file, not a model promise', async () => {
  let modelCalls = 0;
  const bindings = { ...env, CHAT_MODEL: '@cf/test/model', AI: {
    run: () => { modelCalls++; throw Error('website creation must not call AI'); },
  }};
  for (const message of ['Vytvor mi webovú stránku', 'Vytvor mi web pre Dielňa | <script>alert(1)</script>',
    'Postav mi web pre Dielňa Sever | Servis bicyklov na objednávku', 'Trinity, sprav mi web pre Dielňa']) {
    const result = await request('/api/chat',post({message}),bindings);
    assert.equal(result.status,200);
    const data = await result.json();
    assert.equal(data.status,'web-artifact');
    assert.match(data.artifact.html, /^<!doctype html>/);
    assert.doesNotMatch(data.artifact.html, /<script[ >]/);
    assert.match(data.text, /nezverejnila/);
    assert.deepEqual(data.actionReceipts,[]);
  }
  assert.equal(modelCalls,0);
  assert.match((await (await request('/api/chat',post({message:'/sifrovanie'}),bindings)).json()).text,
    /Dvojstranné šifrované správy nie sú/);
});

test('repair and polish change the chat draft, without publishing, invoking AI or retaining it on the server', async () => {
  const bindings = {...env, AI:{run(){throw Error('draft routes must not invoke a model');}}};
  const chat = async (payload) => {
    const result = await request('/api/chat',post(payload),bindings);
    assert.equal(result.status,200);
    return result.json();
  };
  assert.equal((await chat({message:'Oprav web | Nový text.'})).status,'module-text');
  const first = await chat({message:'Postav mi web pre Dielňa | Starý text.'});
  const fixed = await chat({message:'Oprav web | Nový text.',webDraft:first.artifact.draft});
  assert.match(fixed.artifact.html, /<h1>Dielňa<\/h1><p>Nový text\.<\/p>/);
  assert.doesNotMatch(fixed.artifact.html, /Starý text/);
  const polished = await chat({message:'Vylepši web',webDraft:fixed.artifact.draft});
  assert.match(polished.artifact.html, /<style>/);
  assert.match(polished.artifact.html, /Nový text/);
  assert.notEqual(polished.artifact.html,fixed.artifact.html);
  assert.deepEqual(polished.actionReceipts,[]);
  assert.equal((await request('/api/chat',post({message:'Ahoj',webDraft:polished.artifact.draft}),bindings)).status,400);
  assert.equal((await request('/api/chat',post({message:'Vylepši web',webDraft:{...first.artifact.draft,variant:'custom'}}),bindings)).status,400);
});

test('owner modules, builder and private note obey Access and exact methods', async () => {
  const b={REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'prod-fixture',ACCESS_OWNER_EMAIL:'owner@example.test'};
  const ctx={access:{aud:'prod-fixture',getIdentity:async()=>({email:'owner@example.test'})}};
  for(const path of ['/settings','/modules','/web-builder','/private-note/','/private-note/app.js']){
    const req=()=>new Request('https://auru.space'+path);
    assert.equal((await worker.fetch(req(),b)).status,403);
    assert.equal((await worker.fetch(req(),b,ctx)).status,200);
  }
  const modules=await (await worker.fetch(new Request('https://auru.space/modules'),b,ctx)).text();
  assert.match(modules,/https:\/\/auru\.dev\/trinity-rebuild\/mobile\/wallet\//);
  assert.match(modules,/Všeobecné webové vyhľadávanie nie je zapojené/);
  assert.equal((await worker.fetch(new Request('https://auru.space/mobile/wallet/'),b,ctx)).status,404);
});

test('owner can request a scoped UI proposal without a claim of a live edit',async()=>{
  const base='https://auru.space';
  const env={REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'scope',ACCESS_OWNER_EMAIL:'owner@example.test'};
  const ctx={access:{aud:'scope',getIdentity:async()=>({email:'owner@example.test'})}};
  const request=()=>new Request(base+'/api/chat',{method:'POST',
    headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({message:'Trinity, zmeň farbu UI'})});
  assert.equal((await worker.fetch(request(),env)).status,403);
  const x=await (await worker.fetch(request(),env,ctx)).json();
  assert.equal(x.next,'github-workspace');
  assert.match(x.text,/nebola zapísaná ani nasadená/);
  assert.deepEqual(x.actionReceipts,[]);
});

test('the chat clock reads the server instead of asking the model', async () => {
  const start=Date.now();
  const result=await request('/api/chat',post({message:'/čas'}),{
    ...env,CHAT_MODEL:'should-not-run',AI:{run:async()=>assert.fail('clock must not invoke inference')},
  });
  assert.equal(result.status,200);
  const answer=await result.json();
  assert.equal(answer.source.kind,'server-clock');
  assert.equal(answer.source.timeZone,'Europe/Bratislava');
  assert.ok(Date.parse(answer.source.observedAt)>=start && Date.parse(answer.source.observedAt)<=Date.now());
  assert.deepEqual(answer.actionReceipts,[]);
});

test('production workspace and its chat share one portal version; legacy chat still uses the main worker', async () => {
  const {forwardProductionCore, serveMainWorkerChat} = await import('../src/main-core-routing.mjs');
  const origin = 'https://auru.space';
  const email = 'owner@example.test';
  const owner = {access:{aud:'prod-fixture',getIdentity:async()=>({email})}};
  const portalEnv = {REBUILD_MODE:'access-portal', ACCESS_AUDIENCE:'prod-fixture',ACCESS_OWNER_EMAIL:email};
  const mainEnv = {...portalEnv,TRINITY_MAIN_CHAT_DIRECT:'true',
    REBUILD_PORTAL_CORE:{fetch:(request) => worker.fetch(request, portalEnv, owner)}};
  const gateway = async (request, access = owner) =>
    await serveMainWorkerChat(request, mainEnv, access, worker) ??
    await forwardProductionCore(request, {...mainEnv,
      REBUILD_PORTAL_CORE:{fetch:(req) => worker.fetch(req, portalEnv, access)}});
  const get = (path) => gateway(new Request(origin + path));
  const postChat = (path, access, requestOrigin = origin) => gateway(new Request(origin + path, {
    method:'POST', headers:{origin:requestOrigin,'content-type':'application/json'},
    body:JSON.stringify({message:'/vypocitaj 6 * 7'}),
  }), access);

  assert.equal((await get('/')).status,200);
  assert.match(await (await get('/assets/chat.js')).text(), /'api\/workspace\/chat'/);
  const workspace = await postChat('/api/workspace/chat',owner);
  const legacy = await postChat('/api/chat',owner);
  assert.equal(workspace.status,200);
  assert.equal(legacy.headers.get('x-trinity-chat-runtime'),'main-worker');
  assert.match((await workspace.clone().json()).text, /42/);
  assert.deepEqual(await workspace.json(),await legacy.json());
  assert.equal((await postChat('/api/workspace/chat',null)).status,403);
  assert.equal((await postChat('/api/workspace/chat',owner,'https://elsewhere.test')).status,403);
  assert.equal((await request('/api/workspace/chat',post({message:'Ahoj'}))).status,404);
});

test('casual calculator request is deterministic on both chat routes, without a model call', async () => {
  const env = {
    REBUILD_MODE:'access-portal', ACCESS_AUDIENCE:'fixture', ACCESS_OWNER_EMAIL:'test@example.test',
    CHAT_MODEL:'@cf/test/model', AI:{run:()=>assert.fail('Explicit calculator request must not invoke inference')},
  };
  const ctx = { access:{aud:'fixture', getIdentity:async()=>({email:'test@example.test'})} };
  for (const path of ['/api/chat', '/api/workspace/chat']) {
    const request = new Request('https://auru.space'+path,{
      method:'POST', headers:{'content-type':'application/json', origin:'https://auru.space'},
      body:JSON.stringify({message:'Koľko je 6 krát 7?'}),
    });
    const res = await worker.fetch(request,env,ctx);
    assert.equal(res.status,200);
    const out = await res.json();
    assert.match(out.text,/kalkulačky.*42$/);
    assert.deepEqual(out.source,{kind:'local-tool',tool:'calculator',state:'calculated'});
    assert.deepEqual(out.actionReceipts,[]);
  }
});

test('protected landing page advertises four panels and a local-only profile without a named submission', async () => {
  const page = await request('/');
  const markup = await page.text();
  for (const panel of ['start', 'chat', 'tools', 'profile']) {
    assert.match(markup, new RegExp('role="tab" data-workspace-tab="' + panel + '" aria-controls="workspace-' + panel + '"'));
    assert.match(markup, new RegExp('id="workspace-' + panel + '" role="tabpanel"'));
  }
  assert.match(markup,/id="local-profile" data-profile-scope="local-training"/);
  assert.match(markup,/Nejde o účty, oprávnenia ani oddelené histórie chatu/);
  assert.doesNotMatch(markup, /id="profile-name"[^>]+name=/);
});
