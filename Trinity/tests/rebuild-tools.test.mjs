import test from 'node:test';
import assert from 'node:assert/strict';
import { toolReply } from '../src/rebuild-tools.mjs';
import { TOOL_CATALOG } from '../../packages/trinity-v2/src/lib/tool-catalog.mjs';

test('ordinary messages and partial commands pass through', () => {
  for (const text of ['hello', 'show /katalog', '/skriptyX', '/vypocitaj2', null]) {
    assert.equal(toolReply(text), null);
  }
});

test('catalog lists definitions without claiming availability or executing them', () => {
  const list = toolReply('/katalog');
  for (const tool of TOOL_CATALOG) {
    assert.ok(list.includes(tool.id));
    const reply = toolReply('/katalog ' + tool.id);
    assert.ok(reply.includes(tool.worker));
    assert.ok(reply.includes('dostupnosť neoverená'));
    assert.ok(reply.includes('Vyžaduje schválenie: ' + (tool.requiresApproval ? 'áno' : 'nie')));
  }
  assert.match(toolReply('/katalog HASH-CHAINED'), /audit.query/);
  assert.match(toolReply('/katalog .*'), /nenašiel/);
});

test('script search is literal and bounded', () => {
  assert.match(toolReply('/skripty zavislosti'), /check-rebuild-dependencies/);
  assert.match(toolReply('/skripty ; echo injected'), /nenašiel/);
  assert.match(toolReply('/skripty ' + 'x'.repeat(129)), /128/);
});

test('calculator accepts signed decimals but rejects expressions and zero divisors', () => {
  assert.match(toolReply('/vypocitaj 12,5 * 4'), /50$/);
  assert.match(toolReply('/vypocitaj -1 - 4'), /-5$/);
  assert.match(toolReply('/vypocitaj 0.1+0.2'), /0,3$/);
  assert.match(toolReply('/vypocitaj 9 / 3'), /3$/);
  assert.match(toolReply('/vypocitaj 5 / -0'), /Nulou/);
  assert.match(toolReply('/vypocitaj 3 + 2; foo()'), /Zadaj/);
});
