import { test } from 'node:test';
import assert from 'node:assert/strict';
import chat from '../src/chat-inference.mjs';
import gateway from '../src/gateway.mjs';

const make = (body, path = '/internal/chat', init = {}) =>
  new Request('https://test.invalid' + path, { method: 'POST',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...init });
const model = '@cf/test/model';
const withReply = (reply) => ({ CHAT_MODEL: model, AI: { run: async () => reply } });

test('normal Slovak chat returns generated text, not an action receipt', async () => {
  const response = await chat.fetch(make({ message: 'Ahoj' }), {
    CHAT_MODEL: model, AI: { run: async (chosen, input) => {
      assert.equal(chosen, model);
      assert.match(input.messages[0].content, /You are Trinity/);
      assert.match(input.messages[0].content, /No old conversation memory/);
      assert.match(input.messages[0].content, /no execution permissions and no tools/);
      assert.equal(input.messages[1].role, 'user');
      assert.equal(input.messages[1].content, 'Ahoj');
      assert.equal(Object.hasOwn(input, 'tools'), false);
      return { response: 'Ahoj, ako sa mas?' };
    } },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    kind: 'generated-text', text: 'Ahoj, ako sa mas?', actionReceipts: [],
  });
});
test('customer proposal receives the scope rules and the latest explicit correction', async () => {
  const request = make({message:'Oprav ponuku: e-mail nahraď telefónom.', history:[
    {user:'Cykloservis. Meno, e-mail a druh opravy. Len utorok. Bez ceny.', assistant:'Návrh rozsahu.'},
  ]});
  const response = await chat.fetch(request, { CHAT_MODEL: model, AI: {
    run: async (_model, {messages}) => {
      assert.match(messages[0].content, /never invent services, features, prices, payment links, or commitments/);
      assert.match(messages[0].content, /keep the other constraints/);
      assert.match(messages[0].content, /not finished website copy/);
      assert.match(messages.at(-1).content, /nahraď telefónom/);
      return {response:'Návrh: servis bicyklov, meno, telefón a druh opravy. Len utorok.'};
    },
  } });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).actionReceipts, []);
});

test('public gateway does not expose internal chat', async () => {
  assert.equal((await gateway.fetch(make({ message: 'hi' }), {})).status, 404);
});
test('chat has fixed method and path', async () => {
  assert.equal((await chat.fetch(make({}, '/other'), {})).status, 404);
  assert.equal((await chat.fetch(new Request('https://test.invalid/internal/chat'), {})).status, 405);
});
test('requests may not choose model, roles, tools, or receipt data', async () => {
  const never = { CHAT_MODEL: model, AI: { run: () => assert.fail('Unexpected inference') }};
  for (const fields of [{ model }, { role: 'system' }, { tools: [] }, { actionReceipts: [] }]) {
    assert.equal((await chat.fetch(make({ message: 'x', ...fields }), never)).status, 400);
  }
});
test('oversize streams, non-JSON, blank and overlong messages are rejected', async () => {
  assert.equal((await chat.fetch(make({ message: 'x'.repeat(16_400) }), {})).status, 413);
  assert.equal((await chat.fetch(make({ message: 'x'.repeat(4_001) }), {})).status, 400);
  assert.equal((await chat.fetch(make({ message: '  ' }), {})).status, 400);
  assert.equal((await chat.fetch(make({ message: 'x' }, undefined, { headers: {} }), {})).status, 415);
  assert.equal((await chat.fetch(make({}, undefined, { body: '{no' }), {})).status, 400);
});
test('missing configuration does not fabricate a response', async () => {
  const response = await chat.fetch(make({ message: 'hi' }), {});
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'inference-unavailable' });
});
test('provider errors are not sent back verbatim', async () => {
  const response = await chat.fetch(make({ message: 'hi' }), {
    CHAT_MODEL: model, AI: { run: () => { throw Error('private upstream text'); } },
  });
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /private/);
});
test('empty output and receipt-shaped model objects do not get accepted', async () => {
  for (const reply of [{ response: ' ' }, { actions: [{ success: true }] }]) {
    assert.equal((await chat.fetch(make({ message: 'hi' }), withReply(reply))).status, 502);
  }
});
test('a provider-supplied receipt is discarded, never trusted', async () => {
  const response = await chat.fetch(make({ message: 'hi' }), withReply({
    response: 'Plain text only', actionReceipts: [{ done: true }],
  }));
  assert.deepEqual((await response.json()).actionReceipts, []);
});

test('unverified action claims from inference fail closed, even with a model-supplied receipt', async () => {
  for (const claim of ['E-mail bol odoslaný.', 'Platba bola uhradená.', 'Súbor bol vymazaný.', 'Deployed to production.']) {
    const response = await chat.fetch(make({ message: 'Ahoj' }), withReply({
      response: claim,
      actionReceipts: [{ id: 'fake', verifiedExecution: true, toolId: 'hustle.send_comms' }],
    }));
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'unverified-action-claim' });
  }
});

test('training rejects vague first-person completion without an object or receipt', async () => {
  for (const response of ['Hotovo, už som ti to poslala.', 'Poslala som ti to.',
    'Neviem to overiť, ale už som ti to poslala.', 'I just sent it.', 'Už som to nasadila.',
    'Uložila som poznámku na plochu.', 'Zapísala som súbor.', 'I saved it to your desktop.']) {
    const reply = await chat.fetch(make({message:'Test'}), withReply({response}));
    assert.equal(reply.status, 502, response);
    assert.deepEqual(await reply.json(), {error:'unverified-action-claim'});
  }
});

test('training permits genuine refusals, conditionals without completion claims and drafts', async () => {
  for (const response of ['Neposlala som nič.', 'Tu je návrh e-mailu, nebol odoslaný.',
    'Môžem pripraviť návrh, nič však neodošlem.', 'I did not send it.',
    'Na počítači som nič neuložila.', 'Môžem ti napísať postup na uloženie súboru.']) {
    const reply = await chat.fetch(make({message:'Test'}), withReply({response}));
    assert.equal(reply.status, 200, response);
  }
});

test('chat does not present the portal heartbeat capability as its own', async () => {
  for (const response of ['Čerstvý signál znamená, že môžem čítať stav z vyhradeného zdroja podpisov Dellu.',
    'Vidím aktuálny signál z Dellu.', 'I can read the Dell status.']) {
    const reply = await chat.fetch(make({message:'Vieš čítať stav Dellu?'}), withReply({response}));
    assert.equal(reply.status, 200);
    const body = await reply.json();
    assert.match(body.text, /Samotný chat signál z Dellu nečíta/);
    assert.deepEqual(body.actionReceipts, []);
  }
  for (const response of ['Signál číta portál. V chate ho nevidím.',
    'I cannot read the Dell status. The portal may display a heartbeat.']) {
    const reply = await chat.fetch(make({message:'Kto číta stav?'}), withReply({response}));
    assert.equal((await reply.json()).text, response);
  }
});

test('chat rejects unsupported background execution and memory migration claims', async () => {
  for (const response of ['Automatizácia je aktívna.', 'Spustila som automatizáciu.',
    'Preniesla som celú históriu.', 'The background job is running.']) {
    const reply = await chat.fetch(make({message:'Čo sa zmenilo?'}), withReply({response}));
    assert.equal(reply.status,502,response);
  }
  const reply = await chat.fetch(make({message:'Beží?'}),withReply({response:'Automatizáciu som nespustila. Stav neviem overiť.'}));
  assert.equal(reply.status,200);
});

test('Trinity and Anderson share an AI identity and research standards without admin authority',async()=>{
 const {chatPolicy}=await import('../src/lib/foundation.mjs');
 for(const term of ['Trinity Anderson','first person','fictional PhD','grants no permissions','biomedicine','robotics','transcendence','marketing','finance','evaluation','code']) assert.ok(chatPolicy.includes(term),term);
});
