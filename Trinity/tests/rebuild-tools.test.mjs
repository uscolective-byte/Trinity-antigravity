import test from 'node:test';
import assert from 'node:assert/strict';
import { calculationReply, clockReply, toolReply } from '../src/rebuild-tools.mjs';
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

test('server clock handles Bratislava winter and summer across midnight', () => {
  const cases=[
    ['/čas','2026-12-16T23:09:25.000Z',/štvrtok 17. decembra 2026.*00:09:25/u],
    ['Koľko je hodín?', '2026-07-12T22:17:30.000Z',/pondelok 13. júla 2026.*00:17:30/u],
    ['Aký je práve teraz presný dátum, deň v týždni, hodina a minúta na Slovensku v pásme Europe/Bratislava?', '2026-12-16T23:09:25.000Z',/00:09:25/u],
  ];
  for (const [command,iso,expected] of cases) {
    const result=clockReply(command,new Date(iso));
    assert.match(result.text,expected);
    assert.deepEqual(result.source,{kind:'server-clock',timeZone:'Europe/Bratislava',observedAt:iso});
    assert.deepEqual(result.actionReceipts,[]);
  }
  for(const command of ['Ako funguje meranie času?', 'Koľko je hodín v Tokiu?', 'Aký je dátum zajtra?', '/cas extra']) {
    assert.equal(clockReply(command),null);
  }
});

test('natural calculator recognizes only a standalone bounded arithmetic request', () => {
  for (const [message, suffix] of [
    ['Trinity, koľko je 6 krát 7?', '42'], ['Vypočítaj mi 12,5 krát 4!', '50'],
    ['What is 4 divided by 2?', '2'], ['vypočítaj -3 × 2', '-6'], ['Koľko je 3+2?', '5'],
  ]) {
    const reply = calculationReply(message);
    assert.ok(reply.text.endsWith(suffix), message);
    assert.deepEqual(reply.source, {kind:'local-tool',tool:'calculator',state:'calculated'});
    assert.deepEqual(reply.actionReceipts, []);
  }
  for (const message of [
    'Nevypočítaj 6 krát 7', 'Koľko je hodín?', 'Koľko je 6 krát 7 a pošli e-mail',
    'Vypočítaj 2+3+4', 'Koľko je 5 eur krát 4?', 'Vypočítaj 1+2\n2+3',
  ]) assert.equal(calculationReply(message), null, message);
  assert.equal(calculationReply('Koľko je 3 deleno 0?').source.state,'undefined');
  assert.equal(calculationReply('/vypocitaj abc').source.state,'invalid-input');
});
