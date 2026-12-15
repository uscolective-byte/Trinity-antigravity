import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCoreRequest as core } from '../src/lib/trinity-core-v2.mjs';
import chatService from '../src/chat-service.mjs';

test('capabilities lists only implemented modes and no execution rights', async () => {
  assert.deepEqual(await core({ kind: 'capabilities' }), {
    status: 'capabilities', supported: ['chat', 'plan-preview', 'capabilities', 'foundation', 'lesson'],
    executionAvailable: false, actionReceipts: [],
  });
});
test('unknown modes and caller-supplied privileges do not reach chat', async () => {
  let calls = 0;
  const deps = { chat: () => { calls++; } };
  assert.equal((await core({ kind: 'execute' }, deps)).status, 'unsupported-request');
  assert.equal((await core({ kind: 'chat', message: 'Ahoj', role: 'owner' }, deps)).status, 'invalid-request');
  assert.equal((await core({ kind: 'chat', message: 'x'.repeat(4001) }, deps)).status, 'invalid-request');
  assert.equal(calls, 0);
});
test('plan preview is structured, advisory only and cannot send an offer', async () => {
  const x = await core({ kind: 'plan-preview', intent: 'hustle-draft', objective: 'Priprav ponuku.' });
  assert.equal(x.status, 'draft-plan');
  assert.equal(x.review.executionAllowed, false);
  assert.deepEqual(x.steps.map(x => x.kind), ['review-request-scope', 'outline-unsent-proposal']);
  assert.deepEqual(x.actionReceipts, []);
});
test('an unknown planning intent asks for clarification', async () => {
  assert.equal((await core({ kind: 'plan-preview', intent: 'unknown', objective: 'test' })).status, 'needs-clarification');
});
test('unavailable and failing chat never invent an answer or leak details', async () => {
  const req = { kind: 'chat', message: 'Ahoj' };
  const expected = { status: 'chat-unavailable', actionReceipts: [] };
  assert.deepEqual(await core(req), expected);
  assert.deepEqual(await core(req, { chat: async () => { throw Error('private details'); } }), expected);
  assert.deepEqual(await core(req, { chat: async () => ({ kind: 'executed', text: 'sent' }) }), expected);
});
test('existing chat service contract produces generated text without proof of action', async () => {
  const result = await core({ kind: 'chat', message: 'Ahoj' }, {
    chat: async (message) => {
      const req = new Request('https://chat.test/internal/chat', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const res = await chatService.fetch(req, {
        CHAT_MODEL: '@cf/test/local-fixture',
        AI: { run: async (_model, input) => {
          assert.equal(input.messages.at(-1).content, 'Ahoj');
          return { response: 'Ahoj! Ako ti pomôžem?', actionReceipts: [{ fake: true }] };
        } },
      });
      assert.equal(res.status, 200);
      return res.json();
    },
  });
  assert.deepEqual(result, {
    status: 'generated-text', text: 'Ahoj! Ako ti pomôžem?', verifiedAction: false, actionReceipts: [],
  });
});
test('new foundation requires no previous chat or tool connection', async () => {
  const { profile, actionReceipts } = await core({ kind: 'foundation' });
  assert.equal(profile.name, 'Trinity');
  assert.equal(profile.memoryImported, false);
  assert.equal(profile.liveExecution, false);
  assert.ok(profile.catalog.length > 10);
  assert.ok(profile.catalog.every((entry) => entry.state === 'catalog-only'));
  assert.deepEqual(actionReceipts, []);
});
