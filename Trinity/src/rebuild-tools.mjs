import { TOOL_CATALOG } from '../../packages/trinity-v2/src/lib/tool-catalog.mjs';

const scripts = [
  'Trinity/scripts/check-rebuild-dependencies.mjs — kontrola väzieb a závislostí',
  'Trinity/scripts/secrets-store-doctor.mjs — kontrola konfigurácie Secrets Store',
  'scripts/check-trinity-cloud.sh — testy a skúšobné zostavenie oboch portálov',
  'Trinity/scripts/smoke-rebuild.mjs — živé kontroly prístupu a odpovedí portálu',
];

const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const clockZone = 'Europe/Bratislava';
const clockDate = new Intl.DateTimeFormat('sk-SK', {timeZone:clockZone,dateStyle:'full'});
const clockTime = new Intl.DateTimeFormat('sk-SK', {
  timeZone:clockZone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',
});

export function clockReply(command, now = new Date()) {
  if (typeof command !== 'string' || command.length > 240) return null;
  const text = fold(command.trim());
  const explicit = /^\/(?:cas|datum)$/u.test(text);
  const natural = /^(?:trinity[,: ]+)?(?:kolko\s+je(?:\s+(?:prave\s+teraz|teraz))?\s+hodin|(?:aky|aka|ake)\s+je\s+(?:(?:prave\s+teraz|teraz)\s+)?(?:presny\s+|aktualny\s+)?(?:datum|cas|hodina)(?:[,. ]|$)|(?:povedz|ukaz)(?:\s+mi)?\s+aktualny\s+(?:datum|cas)(?:[,. ]|$)|(?:aky|aka|ake)\s+je\s+dnes\s+(?:datum|den)(?:[,. ]|$))/u.test(text);
  if (!explicit && (!natural || /\b(?:v\s+roku|zajtra|vcera|v\s+tokiu|v\s+londyne|v\s+prahe|v\s+utc)\b/u.test(text))) return null;
  return {
    status:'tool-text',
    text:'Na Slovensku je ' + clockDate.format(now) + ' o ' + clockTime.format(now) + ' (' + clockZone + '). Čas je z hodín servera.',
    source:{kind:'server-clock',timeZone:clockZone,observedAt:now.toISOString()},
    actionReceipts:[],
  };
}

const operand = '[+-]?[0-9]{1,12}(?:[.,][0-9]{1,8})?';
const binaryInput = new RegExp('^(' + operand + ') *([+*/-]) *(' + operand + ')$', 'u');
const spokenInput = new RegExp('^(' + operand + ') +'
  + '(plus|minus|krat|times|x|×|delene|deleno|divided by|÷) +(' + operand + ')$', 'u');
const spokenOperator = {
  plus: '+', minus: '-', krat: '*', times: '*', x: '*', '×': '*',
  delene: '/', deleno: '/', 'divided by': '/', '÷': '/',
};
const calculatorHelp = 'Zadaj dve čísla a jeden operátor (+, -, *, /). Príklad: /vypocitaj 12,5 * 4';

function calculate(input) {
  const match = input.length <= 128 ? binaryInput.exec(input) || spokenInput.exec(input) : null;
  if (!match) return { state: 'invalid-input', text: calculatorHelp };
  const [, left, token, right] = match;
  const operator = spokenOperator[token] ?? token;
  const a = Number(left.replace(',', '.'));
  const b = Number(right.replace(',', '.'));
  if (operator === '/' && b === 0) return { state: 'undefined', text: 'Nulou sa nedá deliť.' };
  const value = operator === '+' ? a + b : operator === '-' ? a - b : operator === '*' ? a * b : a / b;
  return { state: 'calculated', text: 'Výsledok z kalkulačky (približne, 12 platných číslic): ' +
    value.toLocaleString('sk-SK', { maximumSignificantDigits: 12, useGrouping: false }) };
}

// Natural phrasing opts in only for one complete, unambiguous arithmetic request.
export function calculationReply(command) {
  if (typeof command !== 'string' || command.length > 240) return null;
  const normalized = fold(command.trim());
  if (/[\r\n\t]/u.test(normalized)) return null;
  const explicit = /^\/vypocitaj(?: +(.*))?$/u.exec(normalized);
  const natural = /^(?:trinity[,: ]+)?(?:kolko je|vypocitaj(?: mi)?|spocitaj(?: mi)?|what is|calculate) +(.+?)[?!]?$/u.exec(normalized);
  if (!explicit && !natural) return null;
  const result = calculate((explicit?.[1] ?? natural?.[1] ?? '').trim());
  if (!explicit && result.state === 'invalid-input') return null;
  return {
    status: 'tool-text', text: result.text,
    source: { kind: 'local-tool', tool: 'calculator', state: result.state }, actionReceipts: [],
  };
}

export function toolReply(command) {
  if (typeof command !== 'string') return null;
  const match = /^\/(katalog|skripty|vypocitaj)(?:\s+([\s\S]*))?$/iu.exec(command.trim());
  if (!match) return null;
  const name = match[1].toLowerCase();
  const input = (match[2] ?? '').trim();
  if (input.length > 128) return 'Skráť vstup na najviac 128 znakov.';
  if (name === 'vypocitaj') return calculate(fold(input)).text;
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
