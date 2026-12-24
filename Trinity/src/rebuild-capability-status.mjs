// Inventory of concrete rebuilt-portal command handlers, not the fleet's aspirational catalog.
// Evaluates configuration and authorization only; never invokes a tool, model, or binding.
const implemented = 'implemented-not-probed';
const configured = 'configured-unverified';
const missing = 'not-configured';
const restricted = 'not-authorized-here';
const unwired = 'not-wired-to-chat';
const state = (enabled) => enabled ? configured : missing;
const modeState = (allowed, available = true) => allowed ? state(available) : restricted;
const row = (id, command, status, effect, en, sk) =>
  ({id,command,status,effect,descriptionEn:en,descriptionSk:sk});

export function workspaceToolStatus(env = {}, {hasScope = false, foundingOwner = false} = {}) {
  const mode = env.REBUILD_MODE;
  const portal = mode === 'access-portal';
  const chatConfigured = typeof env.AI?.run === 'function' &&
    typeof env.CHAT_MODEL === 'string' && env.CHAT_MODEL.startsWith('@cf/');
  const memory = mode === 'access-training' ? env.OPS_TICKETS : portal ? env.CHAT_MEMORY : null;
  const canStorePreview = typeof env.DEV_SITE_PREVIEWS?.get === 'function' &&
    typeof env.DEV_SITE_PREVIEWS?.put === 'function';
  const ownerPortal = portal && hasScope;
  return [
    row('clock','/cas',implemented,'read-only','Server clock in Bratislava.','Serverový čas v Bratislave.'),
    row('calculator','/vypocitaj 12,5 * 4',implemented,'read-only','One arithmetic operation, not arbitrary code.','Jedna matematická operácia, nie spustenie kódu.'),
    row('html-draft','/web Test | Description',implemented,'artifact-draft','Downloadable HTML file; no publication.','HTML súbor na stiahnutie, bez publikácie.'),
    row('public-docs','/precitaj https://developers.cloudflare.com/workers/',implemented,'read-only','Bounded excerpt of allowed public Cloudflare, MDN or O2 pages via the portal UI.','Obmedzený výňatok povolenej verejnej dokumentácie Cloudflare, MDN alebo O2 cez portál.'),
    row('public-github','/repo cloudflare/workers-sdk',implemented,'read-only','Public repository metadata via the portal UI, not private account access.','Verejné údaje repozitára cez portál, nie prístup k súkromnému účtu.'),
    row('browser-link','/open https://auru.dev/',ownerPortal ? implemented : restricted,'handoff-only','Prepares a link to open manually; does not load it or transfer a session.','Pripraví odkaz na ručné otvorenie, stránku nenačíta ani neprenesie reláciu.'),
    row('pc-heartbeat','/pc',state(typeof env.PC_BRIDGE_V3_SUMMARY?.readStatus === 'function'),'read-only','Checks a heartbeat, not device control.','Kontroluje signál, nie ovládanie zariadenia.'),
    row('local-file','/pc open',implemented,'handoff-only','Opens a picker on this browser device, not a remote PC file.','Otvorí výber súboru v tomto zariadení, nie na vzdialenom PC.'),
    row('memory','/memory',modeState(hasScope,typeof memory?.prepare === 'function' && typeof memory?.batch === 'function'),'explicit-storage','One scoped private note; explicit save/read/forget commands.','Jedna súkromná poznámka v rozsahu účtu; príkazy uložiť, čítať, zabudnúť.'),
    row('usc-private-preview','/web-preview usc-retest',modeState(ownerPortal && foundingOwner,canStorePreview),'private-storage','Owner-only private USC template and optional model copy; not arbitrary publishing or live orders.','Súkromná šablóna USC a voliteľné texty modelu iba pre vlastníka; nie ľubovoľné publikovanie ani objednávky.'),
    row('advisory-team','/tim',modeState(ownerPortal,typeof env.advisoryTeam === 'function'),'advice-only','Role-based proposals, not background execution or proof of attendance.','Návrhy podľa rolí, nie práca na pozadí ani dôkaz účasti agentov.'),
    row('model','Ordinary chat',state(chatConfigured),'text-only','Conversation inference; cannot prove external actions.','Konverzačný model; text nepotvrdzuje vykonanie externej akcie.'),
    row('diagnostics','/verify-tools',implemented,'read-only','Runs bounded tool checks; add ai explicitly to test the model.','Spustí obmedzené kontroly nástrojov; voľba ai výslovne testuje model.'),
    row('coding-draft','/coding <task>',modeState(ownerPortal && foundingOwner,chatConfigured),'text-only','Longer owner-only draft; no execution, tests, saving or deployment.','Dlhší návrh kódu pre vlastníka; bez vykonania, testu, uloženia či nasadenia.'),
    row('account-profile','/profile',modeState(hasScope && (portal || mode === 'access-training'),typeof env.OPS_TICKETS?.prepare === 'function' && typeof env.OPS_TICKETS?.batch === 'function'),'read-own-profile','Reads own preferences; database schema and live availability not verified.','Číta vlastné nastavenia; databázová schéma a živá dostupnosť neoverené.'),
    row('evolve-review',null,modeState(ownerPortal && foundingOwner,typeof env.OPS_TICKETS?.prepare === 'function'),'read-only','Owner-only Evolve review view; review decisions are not execution receipts.','Pohľad Evolve iba pre vlastníka; schválenia nie sú dôkazom vykonania.'),
    row('background-job',null,unwired,'none','Legacy workflows exist in source, but this portal chat does not queue or execute them.','Staršie workflow sú v zdrojovom kóde, chat portálu ich však nezaraďuje ani nespúšťa.'),
    row('remote-pc-execution',null,unwired,'none','No remote command or arbitrary local code runner through this chat.','Žiadne vzdialené príkazy ani spúšťanie ľubovoľného kódu cez tento chat.'),
    row('external-account-actions',null,unwired,'none','No direct e-mail, arbitrary web browsing, payment, or deployments through this command catalog.','Žiadny priamy e-mail, ľubovoľný webový prehliadač, platby ani nasadenia cez tento katalóg.'),
  ];
}

const fold = input => input.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const labelsEn = {
  [implemented]:'handler implemented; not probed',
  [configured]:'binding configured; not verified',
  [missing]:'binding not configured here',
  [restricted]:'not authorized in this environment/session',
  [unwired]:'not wired to this chat',
};
const labelsSk = {
  [implemented]:'nástroj implementovaný; bez kontroly',
  [configured]:'väzba nakonfigurovaná; neoverená',
  [missing]:'väzba tu nie je nakonfigurovaná',
  [restricted]:'v tomto prostredí/relácii nepovolené',
  [unwired]:'nezapojené do tohto chatu',
};

export function toolStatusReply(command, env, authorization) {
  if (typeof command !== 'string') return null;
  const match = /^\/(tool-status|stav-nastrojov)(?:[ \t]+([\s\S]*))?$/iu.exec(command.trim());
  if (!match) return null;
  const sk = match[1].toLowerCase() === 'stav-nastrojov';
  const query = fold(match[2] ?? '').trim();
  const valid = query.length <= 64 && /^[a-z0-9 _-]*$/u.test(query);
  const items = valid ? workspaceToolStatus(env, authorization).filter(item =>
    fold([item.id,item.command ?? '',item.descriptionEn,item.descriptionSk].join(' ')).includes(query)) : [];
  const labels = sk ? labelsSk : labelsEn;
  const header = sk ? 'Príkazy portálu: stav implementácie a konfigurácie. Toto nie je živý test a nič som nespustila.' :
    'Portal commands: implementation and configuration status. This is not a live check; nothing was executed.';
  const noMatch = sk ? 'Žiadna zhoda. Zadaj /stav-nastrojov bez filtra.' : 'No match. Use /tool-status without a filter.';
  const lines = items.map(item => item.id + ' — ' + labels[item.status] + '. ' +
    (item.command ? item.command + ': ' : '') + (sk ? item.descriptionSk : item.descriptionEn));
  return {
    status:'tool-text',
    text:[header,...(lines.length ? lines : [noMatch]),sk ? 'Živé kontroly: /over-nastroje.' : 'Live checks: /verify-tools.'].join('\n'),
    source:{kind:'workspace-command-configuration',checksPerformed:false,items:items.map(({descriptionEn,descriptionSk,...item})=>item)},
    actionReceipts:[],
  };
}
