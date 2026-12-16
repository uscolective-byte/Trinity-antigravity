import { TOOL_CATALOG } from '../../packages/trinity-v2/src/lib/tool-catalog.mjs';

const scripts = [
  'Trinity/scripts/check-rebuild-dependencies.mjs — kontrola väzieb a závislostí',
  'Trinity/scripts/secrets-store-doctor.mjs — kontrola konfigurácie Secrets Store',
  'scripts/check-trinity-cloud.sh — testy a skúšobné zostavenie oboch portálov',
  'Trinity/scripts/smoke-rebuild.mjs — živé kontroly prístupu a odpovedí portálu',
];

const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function calculate(input) {
  const match = /^([+-]?\d{1,12}(?:[.,]\d{1,8})?)\s*([+*/-])\s*([+-]?\d{1,12}(?:[.,]\d{1,8})?)$/u.exec(input);
  if (!match) return 'Zadaj dve čísla a jeden operátor (+, -, *, /). Príklad: /vypocitaj 12,5 * 4';
  const [, left, operator, right] = match;
  const a = Number(left.replace(',', '.'));
  const b = Number(right.replace(',', '.'));
  if (operator === '/' && b === 0) return 'Nulou sa nedá deliť.';
  const result = operator === '+' ? a + b : operator === '-' ? a - b : operator === '*' ? a * b : a / b;
  return 'Výsledok (približne, 12 platných číslic): ' +
    result.toLocaleString('sk-SK', { maximumSignificantDigits: 12, useGrouping: false });
}

export function toolReply(command) {
  if (typeof command !== 'string') return null;
  const match = /^\/(katalog|skripty|vypocitaj)(?:\s+([\s\S]*))?$/iu.exec(command.trim());
  if (!match) return null;
  const name = match[1].toLowerCase();
  const input = (match[2] ?? '').trim();
  if (input.length > 128) return 'Skráť vstup na najviac 128 znakov.';
  if (name === 'vypocitaj') return calculate(input);
  const query = fold(input);
  if (name === 'skripty') {
    const found = scripts.filter(entry => fold(entry).includes(query));
    return found.length ? 'Vývojové skripty (bez spustenia)\n' + found.join('\n') : 'Skript sa v zozname nenašiel.';
  }
  const found = TOOL_CATALOG.filter(({ id, domain, worker, description }) =>
    [id, domain, worker, description].some(field => fold(field).includes(query)));
  if (!found.length) return 'V katalógu sa nenašiel žiadny nástroj.';
  const header = 'Katalóg nástrojov (dostupnosť neoverená, bez spustenia)';
  if (found.length === 1) {
    const tool = found[0];
    return [header, tool.id, tool.description, 'Worker: ' + tool.worker,
      'Mení stav: ' + (tool.mutating ? 'áno' : 'nie'),
      'Vyžaduje schválenie: ' + (tool.requiresApproval ? 'áno' : 'nie'),
      'Potrebné oprávnenia: ' + tool.requiredScopes.join(', ')].join('\n');
  }
  return [header, ...found.map(tool => tool.id), 'Podrobnosti: /katalog ' + found[0].id].join('\n');
}
