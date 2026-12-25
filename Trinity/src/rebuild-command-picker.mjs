import { TOOL_CATALOG } from '../../packages/trinity-v2/src/lib/tool-catalog.mjs';

// The only executable option here is inserting existing command text.
// Read-only catalog rows become /katalog queries, NEVER tool calls.
const readOnlyToolOptions = TOOL_CATALOG.filter(tool => !tool.mutating && !tool.requiresApproval).map(tool => [
  '/katalog ' + tool.id, '/katalog ' + tool.id,
  'Opis nástroja (bez spustenia): ' + tool.id + ' · ' + tool.requiredScopes.join(', '),
  'Tool description (not invoked): ' + tool.id + ' · ' + tool.requiredScopes.join(', '),
]);

// Raw browser source matches the voice client pattern. Do not serialize bundled functions:
// Wrangler/esbuild keepNames can inject Worker-only helpers into Function.toString().
// No network or tool execution is available here.
export const commandPickerClient = String.raw`function installCommandPicker({ document, field, uiCopy, isBusy, specialistOptions = [] }) {
  const panel = document.querySelector('#command-suggestions');
  const list = document.querySelector('#command-list');
  const status = document.querySelector('#command-status');
  const triggers = Array.from(document.querySelectorAll('[data-command-prefix]'));
  if (!field || !panel || !list || !status || !triggers.length) return { close() {} };
  const production = panel.dataset.commandMode === 'access-portal';
  const ownerCoding = production && panel.dataset.commandOwner === 'true';
  const catalogEntries = ${JSON.stringify(readOnlyToolOptions)};
  const common = [
    ['/tool-status', '/tool-status', 'Stav implementácie nástrojov', 'Tool implementation status'],
    ['/over-nastroje', '/over-nastroje', 'Overiť nástroje', 'Check tools'],
    ['/cas', '/cas', 'Čas servera', 'Server time'],
    ['/vypocitaj', '/vypocitaj ', 'Kalkulačka – dve čísla', 'Calculator – two operands'],
    ['/katalog', '/katalog ', 'Katalóg, dostupnosť neoverená', 'Catalogue, availability unverified'],
    ['/skripty', '/skripty ', 'Zoznam skriptov, bez spustenia', 'List scripts, no execution'],
    ['/repo', '/repo ', 'Verejný GitHub – organizácia/repozitár', 'Public GitHub – owner/repository'],
    ['/precitaj', '/precitaj ', 'Čítať povolenú verejnú dokumentáciu', 'Read allowlisted public documentation'],
    ['/architektura', '/architektura legacy', 'Pôvodná architektúra', 'Original architecture'],
    ['/archiv', '/archiv trinity', 'Overený archív (ak dostupný)', 'Reviewed archive (if available)'],
    ['/pc', '/pc', 'Stav PC, bez vzdialeného ovládania', 'PC status, no remote control'],
  ];
  const portal = [
    ['/profile', '/profile', 'Moje uložené nastavenia profilu', 'My saved profile preferences'],
    ['/open', '/open ', 'Pripraviť HTTPS odkaz (otvoríš ho ty)', 'Prepare HTTPS link (you open it)'],
    ['/tim', '/tim', 'Prehľad poradných rolí', 'Advisory team overview'],
  ];
  if (ownerCoding) portal.unshift(['/coding', '/coding ', 'Návrh kódu (bez spustenia)', 'Code draft (not executed)']);
  const agents = [
    ['@neo', '/agent neo ', 'Neo – poradné zadanie vývoja', 'Neo – development advice'],
    ['@planner', '/agent planner ', 'Planner – poradný plán', 'Planner – task planning advice'],
    ['@backend', '/agent backend ', 'Backend – poradné kódovanie', 'Backend – coding advice'],
    ['@qa', '/agent qa ', 'QA – poradná kontrola', 'QA – review advice'],
    ['@architect', '/agent architect ', 'Architekt – poradný návrh', 'Architect – design advice'],
    ['@anderson', '/agent anderson ', 'Anderson – poradný rozhovor', 'Anderson – advisory chat'],
    ...specialistOptions.filter(option=>option[0]!=='@anderson'),
  ];
  let activePrefix = '';
  let buttons = [];
  const announce = (sk, en) => { status.textContent = uiCopy(sk,en); };
  function close() {
    activePrefix = '';
    panel.hidden = true;
    list.replaceChildren();
    buttons = [];
    status.textContent = '';
    for (const trigger of triggers) trigger.setAttribute('aria-expanded','false');
  }
  function choose(entry) {
    if (isBusy()) return;
    field.value = entry[1];
    close();
    field.focus();
    field.setSelectionRange(field.value.length,field.value.length);
    announce('Príkaz vložený, ešte neodoslaný.','Command inserted, not sent.');
    if (field.value === '/katalog ') refresh();
  }
  if (ownerCoding && triggers[0].parentElement) {
    const coding = document.createElement('button');
    coding.type = 'button'; coding.className = 'btn';
    coding.textContent = uiCopy('Kódovanie – návrh', 'Coding – draft');
    coding.setAttribute('aria-label', uiCopy('Vložiť návrh kódu, bez vykonania', 'Insert coding draft, not executed'));
    coding.addEventListener('click', () => {
      if (isBusy()) return;
      if (field.value.trim()) {
        announce('Rozpísaná správa zostala nezmenená.','Your existing draft was not changed.');
        field.focus(); return;
      }
      choose(portal[0]);
    });
    triggers[0].parentElement.append(coding);
  }
  function refresh() {
    // Commands are whole-message intents, not arbitrary mentions inside a sentence or an URL.
    const catalogMatch = /^\s*\/katalog +([a-z0-9._-]*)$/iu.exec(field.value);
    const match = /^\s*([/@])([a-z0-9-]*)$/iu.exec(field.value);
    if ((!match && !catalogMatch) || isBusy()) { close(); return; }
    activePrefix = catalogMatch ? '/' : match[1];
    const query = catalogMatch ? '/katalog ' + catalogMatch[1].toLowerCase() : activePrefix + match[2].toLowerCase();
    const entries = (catalogMatch ? catalogEntries : activePrefix === '@' ? (production ? agents : []) : [...(production ? portal : []),...common])
      .filter(entry => entry[0].startsWith(query));
    list.replaceChildren();
    buttons = entries.map(entry => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'command-choice';
      const name = document.createElement('strong');
      name.textContent = entry[0];
      const detail = document.createElement('small');
      detail.textContent = uiCopy(entry[2],entry[3]);
      button.append(name,detail);
      button.addEventListener('click', () => choose(entry));
      button.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); close(); field.focus(); return; }
        const index = buttons.indexOf(button);
        const next = event.key === 'ArrowDown' ? (index+1)%buttons.length :
          event.key === 'ArrowUp' ? (index-1+buttons.length)%buttons.length :
          event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length-1 : -1;
        if (next !== -1) { event.preventDefault(); buttons[next].focus(); }
      });
      list.append(button);
      return button;
    });
    panel.hidden = false;
    for (const trigger of triggers) trigger.setAttribute('aria-expanded',String(trigger.dataset.commandPrefix === activePrefix));
    announce(
      entries.length ? 'Možnosti: '+entries.length+'. Vyber príkaz, potom ho odošli.' : 'Žiadne zodpovedajúce možnosti v tomto režime.',
      entries.length ? entries.length+' options. Choose a command, then send it.' : 'No matching options in this mode.'
    );
  }
  for (const trigger of triggers) trigger.addEventListener('click', () => {
    if (isBusy()) return;
    const prefix = trigger.dataset.commandPrefix;
    if (activePrefix === prefix && !panel.hidden) { close(); field.focus(); return; }
    if (field.value.trim() && !(activePrefix && !panel.hidden && /^\s*[/@][a-z0-9-]*$/iu.test(field.value))) {
      announce('Rozpísaná správa zostala nezmenená.','Your existing draft was not changed.');
      field.focus();
      return;
    }
    field.value = prefix;
    field.focus();
    field.setSelectionRange(1,1);
    refresh();
  });
  field.addEventListener('input',refresh);
  field.addEventListener('keydown',event => {
    if (panel.hidden || event.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (buttons.length === 1 && event.key === 'Enter') {
      event.preventDefault(); buttons[0].click(); return;
    }
    if (buttons.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      buttons[event.key === 'ArrowDown' ? 0 : buttons.length-1].focus();
    }
  });
  return { close };
}`;
