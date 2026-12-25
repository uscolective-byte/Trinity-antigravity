import { eduReply } from './rebuild-academy-catalog.mjs';
import { connectionState, navigationTarget } from './rebuild-connection-status.mjs';
import { formatSchoolReply } from './curriculum/self-improvement.mjs';
import { renderSchoolPage, schoolClientJs } from './rebuild-school-ui.mjs';
import { toolCheck, toolCheckCommand } from './rebuild-tool-check.mjs';
import { toolStatusReply } from './rebuild-capability-status.mjs';
import { trinityVoiceClient } from './trinity-voice.mjs';
import { handleGitHubWorkspace, connectorCatalog } from './rebuild-github-ui.mjs';
import { handlePrivateNote } from './rebuild-private-note.mjs';
import { handleWebBuilder, buildStaticPage } from './rebuild-web-builder.mjs';
import { publishUSC, serveUSC } from './rebuild-usc-preview.mjs';
import { uscRetestCommand, publishUSCRetest, serveUSCRetest } from './rebuild-usc-retest.mjs';
import { calculationReply, clockReply, toolReply } from './rebuild-tools.mjs';
import { memoryRequest } from './rebuild-memory.mjs';
import { conversationsRequest, durableMessage, searchConversationHistory, eraseDurableTextMemory } from './rebuild-durable-chat.mjs';
import { accountProfileScope, accountProfileSummary, handleAccountProfile } from './rebuild-account-profile.mjs';
import { createOpsTicket, listOpsTickets, decideOpsTicket } from './rebuild-ops-tickets.mjs';
import { renderOps } from './rebuild-ops-ui.mjs';
import { readEvolveReview, renderEvolveReview } from './rebuild-evolve.mjs';
import { portalCss, renderPortal } from './rebuild-portal-ui.mjs';
import { commandPickerClient } from './rebuild-command-picker.mjs';
import { specialistOptions } from './specialist-roles.mjs';
import { handleWallet } from './rebuild-wallet.mjs';
import { githubLatestTrinityCommit, githubLookup, handleMobile } from './rebuild-mobile.mjs';
import { readPublicPage } from './rebuild-public-reader.mjs';
import { resolveWebIntent } from './rebuild-web-intent.mjs';
import { phoneClient, phonePanel } from './rebuild-phone-ui.mjs';
import { voiceSessionClient, voiceSessionPanel } from './rebuild-voice-session.mjs';
import { readReviewedArchive } from './rebuild-archive.mjs';
import { boundedBriefText, briefKeys, parseHustleBrief, hustleDraft } from './rebuild-hustle-brief.mjs';
import { readRebuildBridgeStatus } from './rebuild-bridge-status.js';
import { verifyRebuildAccess, portalOwnerSessionKind, portalOwnerProfileStorageScope } from './rebuild-access.js';
import core from '../../packages/trinity-v2/src/workers/core-v2-candidate.mjs';
import { codingCommand } from '../../packages/trinity-v2/src/lib/chat-bounds.mjs';
import { foundation, getLesson, lessonIds, normalizeTrainingHistory, trainingCases } from '../../packages/trinity-v2/src/lib/foundation.mjs';

import { omegaReply } from '../../packages/trinity-v2/src/lib/academy-omega.mjs';
import { getHandbook, handbookTopic, canonicalOath, academyReply } from '../../packages/trinity-v2/src/lib/rebuild-knowledge.mjs';

const stagingHost = 'auru.dev';
const portalHost = 'auru.space';
const stagingPrefix = '/trinity-rebuild';
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const headers = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
const json = (body, status = 200, extra) => Response.json(body, { status, headers: { ...headers, ...extra } });
const method = (allowed) => json({ error: 'method-not-allowed' }, 405, { allow: allowed });
const htmlEscape = (s) => s.replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const html = (content, options = {}) => new Response(
  '<!doctype html><html lang="' + (options.lang === 'en' ? 'en' : 'sk') + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Trinity</title>' + (options.stylesheet ? '<link rel="stylesheet" href="' + options.stylesheet + '">' : '') + '<main>' + content + '</main></html>',
  { status: options.status ?? 200, headers: { ...headers, 'content-type': 'text/html; charset=utf-8',
    'content-security-policy': headers['content-security-policy']
      .replace("form-action 'none'", options.form ? "form-action 'self'" : "form-action 'none'") +
      (options.stylesheet ? "; style-src 'self'" : '') + (options.portrait ? "; img-src data:" : ''), } },
);
const webEditCommand = /^(?:trinity[, ]+)?(uprav|oprav|vylep[šs]i)(?:\s+mi)?\s+(?:(?:tento|posledn[ýy])\s+)?web(?:ov[úu] str[áa]nku|str[áa]nku)?\s*(?:\|([\s\S]*)|[.!?])?$/iu;
const staticChat = `
const resolveWebIntent = (${resolveWebIntent.toString()});
const form = document.querySelector('#chat');
const uiCopy = (sk,en) => document.documentElement?.lang === 'en' ? en : sk;
const field = document.querySelector('#message');
const result = document.querySelector('#result');
const clear = document.querySelector('#clear-chat');
const pc = document.querySelector('#check-pc');
const summary = document.querySelector('#pc-summary');
const turns = document.querySelector('#turns');
const composeStatus = document.querySelector('#compose-status');
const send = form.querySelector('button[type="submit"]');
const history = [];
const voice = (() => {
  ${trinityVoiceClient}
  return installTrinityVoice({ document, window: typeof window === 'undefined' ? null : window, field, isBusy: () => busy });
})();
let previous = '';
let busy = false;
${commandPickerClient}
const commandPicker = installCommandPicker({ document, field, uiCopy, isBusy: () => busy, specialistOptions: ${JSON.stringify(specialistOptions)} });
let downloadUrl;
let draftPage;
const isWebEdit = new RegExp(${JSON.stringify(webEditCommand.source)}, 'iu');
const isToolCheck = new RegExp(${JSON.stringify(toolCheckCommand.source)}, 'iu');
const isCodingDraft = new RegExp(${JSON.stringify(codingCommand.source)}, 'iu');
const workspaceTabs = (() => {
  const tabs = Array.from(document.querySelectorAll('[data-workspace-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-workspace-panel]'));
  if (!tabs.length || tabs.length !== panels.length) return () => {};
  const activate = (tab, focus = false) => {
    if (!tabs.includes(tab)) return;
    for (const item of tabs) {
      const current = item === tab;
      item.setAttribute('aria-selected', String(current));
      item.tabIndex = current ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.id !== tab.getAttribute('aria-controls');
    if (focus) tab.focus();
  };
  const show = (name, focus = false) => activate(tabs.find((tab) => tab.dataset.workspaceTab === name), focus);
  tabs[0].parentElement.hidden = false;
  show('start');
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', (event) => {
      const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
      if (next < 0) return;
      event.preventDefault();
      activate(tabs[next], true);
    });
  });
  document.querySelectorAll('[data-workspace-open]').forEach((button) => {
    button.addEventListener('click', () => show(button.dataset.workspaceOpen, true));
    button.disabled = false;
  });
  return show;
})();

const localePicker = document.querySelector('#workspace-language');
if (localePicker) {
  const languageKey = 'trinity.workspace-language.v1';
  const labels = {chat:['Chat','Chat'],start:['Dashboard','Prehľad'],anderson:['Anderson','Anderson'],profile:['Profile','Profil'],settings:['Settings','Nastavenia']};
  const apply = lang => {
    const sk = lang === 'sk';
    document.documentElement.lang = sk ? 'sk' : 'en';
    for (const tab of document.querySelectorAll('[data-workspace-tab]')) {
      const pair = labels[tab.dataset.workspaceTab];
      if (pair && tab.lastChild?.nodeType === 3) tab.lastChild.textContent = pair[sk ? 1 : 0];
    }
    field.placeholder = sk ? 'Napíš Trinity…' : 'Message Trinity…';
    localePicker.value = sk ? 'sk' : 'en';
  };
  let saved = 'en';
  try { saved = localStorage.getItem(languageKey) || 'en'; } catch {}
  apply(saved);
  localePicker.addEventListener('change',()=>{
    apply(localePicker.value);
    try { localStorage.setItem(languageKey,localePicker.value); } catch {}
  });
}
const workroomList = document.querySelector('#workroom-list');
const workroomClear = document.querySelector('#workroom-clear');
const workroomKey = 'trinity.workroom-origins.v1';
const safeNavigation = (${navigationTarget.toString()});
const siteOrigins = [];
function renderWorkroomSites() {
  if (!workroomList) return;
  workroomList.replaceChildren();
  for (const origin of siteOrigins) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = origin;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = origin;
    item.append(link);
    workroomList.append(item);
  }
}
function rememberWorkroomOrigin(target) {
  if (!workroomList || !safeNavigation(target)) return;
  const origin = new URL(target).origin;
  const old = siteOrigins.indexOf(origin);
  if (old >= 0) siteOrigins.splice(old,1);
  siteOrigins.unshift(origin);
  siteOrigins.splice(10);
  try { sessionStorage.setItem(workroomKey,JSON.stringify(siteOrigins)); } catch {}
  renderWorkroomSites();
}
if (workroomList) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(workroomKey) || '[]');
    if (Array.isArray(saved)) for (const origin of saved.slice(0,10)) {
      if (safeNavigation(origin) && new URL(origin).origin === origin && !siteOrigins.includes(origin)) siteOrigins.push(origin);
    }
  } catch {}
  renderWorkroomSites();
  workroomClear?.addEventListener('click',()=>{
    siteOrigins.length = 0;
    try { sessionStorage.removeItem(workroomKey); } catch {}
    renderWorkroomSites();
  });
}
const profileForm = document.querySelector('#local-profile');
if (profileForm) {
  const name = document.querySelector('#profile-name');
  const focus = document.querySelector('#profile-focus');
  const status = document.querySelector('#profile-status');
  const greeting = document.querySelector('#profile-greeting');
  const remove = document.querySelector('#profile-remove');
  const picker = document.querySelector('#profile-picker');
  const add = document.querySelector('#profile-add');
  const key = 'trinity.local-profiles.v1.' + profileForm.dataset.profileScope;
  const validFocus = (value) => ['all', 'building', 'research', 'business'].includes(value);
  let entries = [];
  let active = '';
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const seen = new Set();
    if (Array.isArray(saved?.entries)) entries = saved.entries.slice(0, 6).filter((entry) => {
      if (typeof entry?.id !== 'string' || entry.id.length > 70 || seen.has(entry.id) ||
        typeof entry.name !== 'string' || !entry.name.trim() || entry.name.length > 48 || !validFocus(entry.focus)) return false;
      seen.add(entry.id);
      return true;
    });
    active = saved?.active === '' ? '' : entries.some((entry) => entry.id === saved?.active) ? saved.active : entries[0]?.id ?? '';
  } catch {}
  const persist = (next, selected) => {
    try {
      localStorage.setItem(key, JSON.stringify({entries:next, active:selected}));
      entries = next;
      active = selected;
      return true;
    } catch { status.textContent = uiCopy("Prehliadač neumožnil uložiť profily.","The browser could not save profiles."); return false; }
  };
  const renderProfile = () => {
    const current = entries.find((entry) => entry.id === active);
    name.value = current?.name ?? '';
    focus.value = current?.focus ?? 'all';
    greeting.textContent = current ? uiCopy("Vitaj, ","Welcome, ") + current.name + '.' : uiCopy("Vyber, na čom chceš pracovať.","Welcome, Basterix.");
    document.querySelector('#profile-focus-label').textContent =
      current?.focus && current.focus !== 'all' ? uiCopy("Zameranie: ","Focus: ") + focus.selectedOptions[0].textContent : '';
    document.querySelector('#profile-save').textContent = current ? uiCopy("Uložiť zmeny","Save changes") : uiCopy("Vytvoriť profil","Create profile");
    remove.hidden = !current;
    add.hidden = !current || entries.length >= 6;
    picker.replaceChildren();
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = uiCopy("Nový pracovný profil","New workspace profile");
    empty.disabled = entries.length >= 6;
    picker.append(empty);
    for (const entry of entries) {
      const option = document.createElement('option');
      option.value = entry.id;
      option.textContent = entry.name;
      picker.append(option);
    }
    picker.value = active;
  };
  renderProfile();
  const select = (id) => {
    if (id && !entries.some((entry) => entry.id === id)) return;
    if (persist(entries, id)) {
      renderProfile();
      status.textContent = id ? uiCopy("Profil je aktívny v tomto prehliadači.","Profile is active in this browser.") : uiCopy("Vytvor nový pracovný profil.","Create a workspace profile.");
    } else picker.value = active;
  };
  picker.addEventListener('change', () => select(picker.value));
  add.addEventListener('click', () => { select(''); name.focus(); });
  profileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const clean = name.value.trim();
    if (!clean || clean.length > 48 || !validFocus(focus.value)) {
      status.textContent = uiCopy("Zadaj prezývku (1 až 48 znakov) a vyber zameranie.","Enter a nickname (1–48 characters) and choose a focus.");
      return;
    }
    if (!active && entries.length >= 6) {
      status.textContent = uiCopy("V tomto prehliadači môžeš mať najviac šesť profilov.","This browser supports up to six profiles.");
      return;
    }
    const id = active || crypto.randomUUID();
    const next = {id, name:clean, focus:focus.value};
    if (persist(active ? entries.map((entry) => entry.id === id ? next : entry) : [...entries, next], id)) {
      renderProfile();
      status.textContent = uiCopy("Profil je uložený v tomto prehliadači.","Profile saved in this browser.");
    }
  });
  remove.addEventListener('click', () => {
    const next = entries.filter((entry) => entry.id !== active);
    if (persist(next, next[0]?.id ?? '')) {
      renderProfile();
      status.textContent = uiCopy("Lokálny profil bol odstránený.","Local profile removed.");
      (next.length ? picker : name).focus();
    }
  });
}

function resetDownload() {
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = undefined;
}
function showPageDownload(html) {
  downloadUrl = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = 'trinity-web.html';
  link.textContent = uiCopy("Stiahnuť vytvorenú stránku HTML","Download HTML page");
  result.append(document.createElement('br'), link);
}

function showLocalFilePicker() {
  const label = document.createElement('label');
  label.append(uiCopy("Vyber textový súbor: ","Choose a text file: "));
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.txt,.md,.csv,.log,.json';
  const preview = document.createElement('pre');
  preview.setAttribute('aria-live', 'polite');
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    picker.value = '';
    preview.textContent = '';
    if (!file) return;
    if (!/[.](?:txt|md|csv|log|json)$/i.test(file.name) || file.size > 256 * 1024) {
      preview.textContent = uiCopy("Vyber textový súbor do 256 KiB.","Choose a text file up to 256 KiB.");
      return;
    }
    picker.disabled = true;
    try { preview.textContent = await file.text(); }
    catch { preview.textContent = uiCopy("Súbor sa nepodarilo prečítať.","Could not read the file."); }
    finally { picker.disabled = false; }
  });
  label.append(picker);
  result.append(document.createElement('br'), label, preview);
}

function addTurn(actor, message, user = false) {
  const turn = document.createElement('div');
  turn.className = user ? 'turn is-user' : 'turn';
  const name = document.createElement('b');
  name.textContent = actor;
  const text = document.createElement('p');
  text.textContent = message;
  turn.append(name, text);
  turns.append(turn);
  while (turns.childElementCount > 10) turns.firstElementChild.remove();
}

clear.addEventListener('click', () => {
  history.length = 0;
  voice.reset();
  draftPage = undefined;
  resetDownload();
  turns.replaceChildren();
  previous = '';
  field.value = '';
  commandPicker.close();
  result.textContent = '';
  composeStatus.textContent = '';
  field.focus();
});

pc.addEventListener('click', () => sendMessage('/pc', false));
form.ownerDocument?.querySelectorAll('[data-compose]').forEach((button) => {
  button.addEventListener('click', () => {
    if (busy) return;
    workspaceTabs('chat');
    if (field.value.trim()) {
      composeStatus.textContent = uiCopy("Rozpísané zadanie zostalo nezmenené. Najprv ho odošli alebo vymaž.","Your draft remains unchanged. Send or clear it first.");
      field.focus();
      return;
    }
    commandPicker.close();
    field.value = button.dataset.compose;
    composeStatus.textContent = uiCopy("Príkaz je v zadaní. Zatiaľ sa neodoslal.","Command added to the draft. It has not been sent.");
    field.focus();
  });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage(field.value.trim(), true);
});
async function sendMessage(message, useDraft) {
  if (!message || busy) return;
  busy = true;
  commandPicker.close();
  voice.reset();
  resetDownload();
  send.disabled = true; clear.disabled = true; pc.disabled = true;
  composeStatus.textContent = '';
  if (previous) addTurn('Trinity', previous);
  addTurn(uiCopy("Ty","You"), useDraft ? message : uiCopy("Overiť stav PC","Check PC status"));
  const recent = [...history];
  const payload = () => JSON.stringify({
    message,
    ...(recent.length ? { history: recent } : {}),
    ...(draftPage && isWebEdit.test(message) ? { webDraft: draftPage } : {}),
  });
  while (recent.length && new TextEncoder().encode(payload()).length > 15000) recent.shift();
  if (useDraft) field.value = '';
  result.textContent = uiCopy("Čakám na odpoveď…","Waiting for reply…");
  let restore = false;
  let timeout;
  let requestTimedOut = false;
  const requestTimeoutMs = isCodingDraft.test(message) ? 60000 : 20000;
  try {
    const webIntent = resolveWebIntent(message);
    const endpoint = isCodingDraft.test(message) ? (location.hostname === 'auru.space' ? 'api/workspace/chat' : 'api/chat')
      : isToolCheck.test(message) ? 'api/tools/check'
      : message.toLowerCase() === '/architektura legacy' ? 'api/knowledge/legacy'
      : message.toLowerCase() === '/archiv trinity' ? 'api/knowledge/archive'
      : webIntent?.kind === 'repo' ? 'api/web/repo'
      : webIntent?.kind === 'page' ? 'api/web/page' :
        location.hostname === 'auru.space' ? 'api/workspace/chat' : 'api/chat';
    const controller = new AbortController();
    timeout = setTimeout(() => {
      requestTimedOut = true;
      controller.abort();
    }, requestTimeoutMs);
    const res = await fetch(new URL(endpoint, location.href), {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: payload(), signal: controller.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json') || res.redirected) {
      restore = true;
      result.textContent = res.redirected || res.status === 401 || res.status === 403
        ? uiCopy("Prístup k chatu sa nepodarilo overiť.","Could not verify access to chat.")
        : uiCopy("Server nevrátil odpoveď chatu.","The server did not return a chat response.");
      return;
    }
    const reply = await res.json();
    if ((res.status === 401 || res.status === 403) && reply.status !== 'memory-text') {
      restore = true;
      result.textContent = uiCopy("Prístup k chatu sa nepodarilo overiť.","Could not verify access to chat.");
      return;
    }
    const hasText = typeof reply.text === 'string' && reply.text.trim().length > 0;
    const answered = hasText && res.ok && ['memory-text', 'tool-text', 'generated-text', 'handbook-text', 'bridge-status-text', 'capabilities-text', 'module-text', 'web-artifact'].includes(reply.status);
    const inferenceMessage = ({
      'inference-timeout': uiCopy("Model neodpovedal načas. Skús správu znova; nič sa nevykonalo.","The model timed out. Retry your message; no action was executed."),
      'inference-unavailable': uiCopy("Model je momentálne nedostupný. Skús správu neskôr alebo /over-nastroje.","The model is unavailable. Try again later or use /verify-tools."),
      'invalid-inference-output': uiCopy("Model vrátil neplatnú odpoveď. Skús otázku znova.","The model returned an invalid response. Try your question again."),
    })[reply.reason];
    result.textContent = answered || (hasText && reply.status === 'memory-text')
      ? reply.text : reply.status === 'blocked-action-claim'
        ? uiCopy("Model navrhol nepotvrdenú vykonanú akciu. Nič som neodoslala ani nezmenila. Skús otázku formulovať ako návrh.","The model made an unverified action claim. Nothing was sent or changed. Ask for a proposal instead.")
        : reply.status === 'chat-unavailable' && inferenceMessage ? inferenceMessage
        : uiCopy("Odpoveď nie je dostupná alebo ju nebolo možné bezpečne zobraziť.","The response is unavailable or could not be displayed safely.");
    if (res.ok && reply.status === 'module-text' && reply.next === 'workspace-link' && ['navigation-handoff','generated-dev-preview'].includes(reply.source?.kind)) {
      const target = (${navigationTarget.toString()})(reply.source.url);
      if (target) {
        const shortcut = document.createElement('a');
        shortcut.href = target;
        shortcut.target = '_blank';
        shortcut.rel = 'noopener noreferrer';
        shortcut.textContent = uiCopy('Otvoriť stránku','Open page');
        shortcut.addEventListener('click',()=>rememberWorkroomOrigin(target));
        result.append(document.createElement('br'), shortcut);
      }
    }
    if (res.ok && reply.status === 'module-text' && reply.next === 'github-workspace') {
      const shortcut = document.createElement('a');
      shortcut.href = new URL('github', location.href);
      shortcut.textContent = uiCopy("Otvoriť návrh zmeny na GitHube","Open GitHub change draft");
      result.append(document.createElement('br'), shortcut);
    }
    if (res.ok && reply.status === 'web-artifact' && typeof reply.artifact?.html === 'string') {
      draftPage = reply.artifact.draft;
      showPageDownload(reply.artifact.html);
    }
    if (res.ok && reply.status === 'module-text' && reply.next === 'local-file-preview') {
      showLocalFilePicker();
    }
    restore = !answered;
    if (answered && reply.status === 'generated-text') voice.setReply(reply.text);
    if (answered && reply.status === 'generated-text' && !message.startsWith('/memory')) {
      history.push({ user: message.slice(0,800), assistant: reply.text.slice(0,800) });
      if (history.length > 3) history.shift();
    }
    if (res.ok && reply.status === 'bridge-status-text') {
      summary.dataset.state = reply.source?.status ?? 'unverified';
      summary.textContent = reply.text;
    } else if (!res.ok && message === '/pc') {
      summary.dataset.state = 'unverified';
      summary.textContent = uiCopy("Aktuálny stav sa nepodarilo overiť.","Could not verify current status.");
    }
  } catch {
    restore = true;
    result.textContent = requestTimedOut ? uiCopy("Chat neodpovedal do " + (requestTimeoutMs / 1000) + " sekúnd. Skús správu odoslať neskôr.","Chat did not respond within " + (requestTimeoutMs / 1000) + " seconds. Try sending again later.") : uiCopy("Spojenie s chatom zlyhalo.","Chat connection failed.");
    if (message === '/pc') {
      summary.dataset.state = 'unverified';
      summary.textContent = uiCopy("Aktuálny stav sa nepodarilo overiť.","Could not verify current status.");
    }
  } finally {
    clearTimeout(timeout);
    if (result.parentElement?.classList?.contains('conversation')) {
      result.parentElement.scrollTop = result.offsetTop;
    }
    previous = result.firstChild?.textContent ?? result.textContent;
    if (restore && useDraft) {
      if (!field.value) field.value = message;
      else {
        const details = document.createElement('details');
        const title = document.createElement('summary');
        title.textContent = uiCopy("Zobraziť pôvodnú správu","Show original message");
        const recovered = document.createElement('textarea');
        recovered.setAttribute('aria-label', uiCopy("Pôvodná správa","Original message"));
        recovered.readOnly = true;
        recovered.rows = 3;
        recovered.value = message;
        details.append(title, recovered);
        result.append(details);
      }
    }
    send.disabled = false; clear.disabled = false; pc.disabled = false; busy = false;
  }
}
`;
const home = (prefix, mode, foundingOwner = false) => html(renderPortal(prefix, mode, lessonIds.map((id) =>
  ({id,title:getLesson(id).title})), htmlEscape, {foundingOwner}), {lang:mode === 'access-portal' ? 'en' : 'sk',portrait:mode === 'access-portal',stylesheet:prefix+'/ops.css'});

const bridgeLabels = {
  'not-configured': 'Zdroj stavu nie je pripojený. Neviem, či je PC online.',
  'unverified': 'Stav sa nepodarilo overiť. Neviem, či je PC online.',
  'no-signal': 'Zdroj nehlási žiadny signál.',
  'stale-signal': 'Posledný signál je starý. Nepotvrdzuje, že je PC teraz online.',
  'recent-signal': 'Zdroj hlási čerstvý signál. To nie je potvrdenie ovládania PC.',
};

const getBridgeState = (env) => readRebuildBridgeStatus(env?.PC_BRIDGE_V3_SUMMARY, {
  minuteHeartbeat: env.REBUILD_MODE === 'access-training' ||
    (env.REBUILD_MODE === 'access-portal' && env.PC_BRIDGE_SIGNAL_PROFILE === 'signed-dell-minute'),
});
const pcQuestion = /^(?:\/pc|je (?:pc|dell|basterix) online[?.]?|(?:over|skontroluj) (?:stav )?(?:pc|dellu|basterixu)[?.]?|stav pc(?: bridge)?[?.]?)$/iu;
const pcFileCommand = /^(?:\/pc\s+(?:open|otvor)(?:\s|$)|(?:trinity[, ]+)?otvor(?:i[ťt])?(?:\s+mi)?\s+s[úu]bor(?:\s|[.!?]|$))/iu;

const capabilitiesQuestion = /^(?:\/nastroje|čo (?:vieš|dokážeš|môžeš)(?: (?:urobiť|robiť))?[?.]?|aké (?:máš|vieš použiť) nástroje[?.]?)$/iu;

const moduleCommand = /^\/(moduly|wallet|hustle|sifrovanie|web|vyvoj|github)$/iu;
const appearanceCommand = /^(?:trinity[, ]+)?(?:zme[ňn]|uprav)(?:\s+\S+){0,4}\s+(?:farbu|ui|vzh[ľl]ad|rozhranie)(?:\s|[.!?]|$)/iu;
const websiteCommand = /^(?:trinity[, ]+)?(?:\/web\s+|(?:vytvor|postav|sprav|urob)(?: mi)? (?:webov[úu] str[áa]nku|webstr[áa]nku|web)(?:[ 	]+(?:pre[ 	]+)?|(?=$|[.!?])))([\s\S]*)$/iu;
const environmentInfo = (env) => env.REBUILD_MODE === 'access-portal' ? 'Produkcia' :
  env.REBUILD_MODE === 'access-training' ? 'Tréning' : 'Lokálne';

function isPageDraft(draft) {
  return draft && typeof draft === 'object' && !Array.isArray(draft) &&
    Object.keys(draft).length === 3 && typeof draft.title === 'string' &&
    draft.title.trim().length > 0 && draft.title.length <= 100 &&
    typeof draft.description === 'string' && draft.description.trim().length > 0 &&
    draft.description.length <= 2000 && ['plain', 'polished'].includes(draft.variant);
}

function pageDraftReply(draft, text) {
  if (!isPageDraft(draft)) return json({status:'module-text',
    text:'Názov môže mať najviac 100 znakov a text 2 000 znakov.',actionReceipts:[]});
  return json({status:'web-artifact',text,artifact:{
    html:buildStaticPage(draft.title,draft.description,draft.variant), draft,
  },actionReceipts:[]});
}

function moduleKnowledge(env) {
  const local = env.REBUILD_MODE === 'local-training';
  return {
    moduly: 'Som Trinity pre Underground Street Collective. Môj prevádzkový sprievodca je v položke Moduly; stav služby si overím samostatne.',
    wallet: local ? 'Wallet v lokálnom tréningu nie je dostupný.' : 'Wallet je súkromný tréningový náhľad MetaMask iba na čítanie. Celá adresa zostáva v prehliadači, nič nepodpisujem a platby Base sú vypnuté. Na otvorenie použi Wallet v moduloch.',
    hustle: local ? 'Hustle formulár je dostupný v chránenom portáli.' : 'Hustle vytvorí návrh ponuky a export TXT. Neoslovuje zákazníka, neodosiela e-mail a neprijíma platbu.',
    sifrovanie: 'Šifrovaná poznámka pracuje len v prehliadači a nič neposiela. Dvojstranné šifrované správy nie sú v novom portáli zapojené.',
    web: 'Viem vytvoriť stiahnuteľnú HTML stránku. Napíš „Vytvor mi web pre Názov | Text stránky“ alebo otvor formulár Vytvoriť web. Zverejnenie je iný krok.',
    github: 'V pracovisku GitHub vieš pripraviť zadanie, návrh dokumentácie alebo zmenu akcentu rozhrania. Zápis potrebuje pripojené poverenie a výslovné schválenie. Návrh nie je merge ani deploy.',
    vyvoj: 'V zadaní na zmenu uveď cieľ, dotknuté súbory a podmienku úspechu. Portál nemá zápis do GitHubu, inštaláciu ani automatické zverejnenie. Schválený záznam nie je zmena ani vykonanie.',
  };
}

function modulesPage(prefix, env, settings = false) {
  const wallet = env.REBUILD_MODE === 'access-training' ? prefix + '/mobile/wallet/' : 'https://auru.dev/trinity-rebuild/mobile/wallet/';
  const lookup = env.REBUILD_MODE === 'access-training' ? prefix + '/mobile/' : 'https://auru.dev/trinity-rebuild/mobile/';
  const info = moduleKnowledge(env), anchor = (path, label) => '<a href="' + htmlEscape(path) + '">' + htmlEscape(label) + '</a>';
  const modules = [
    ['web','Vytvoriť web',info.web,'/web-builder','Otvoriť formulár'],
    ['hustle','Hustle',info.hustle,'/learn/hustle?proposal=custom','Pripraviť návrh ponuky'],
    ['wallet','Wallet',info.wallet,null,'Otvoriť tréningový Wallet ↗',wallet],
    ['encrypted','Šifrovaná poznámka',info.sifrovanie,'/private-note/','Otvoriť šifrovanú poznámku'],
    ['search','Hľadať','Všeobecné webové vyhľadávanie nie je zapojené. Tréning má živý overiteľný verejný GitHub lookup.',null,'Otvoriť čítanie GitHubu v tréningu ↗',lookup],
    ['development','Vývoj',info.vyvoj,'/ops','Otvoriť prevádzku a schvaľovanie'],
    ['github','GitHub',info.github,'/github','Otvoriť pracovisko GitHub'],
    ['phone','Telefón a SIM','Otvorí vytáčanie na tvojom zariadení. Bez priameho prístupu k eSIM.','/phone','Pripraviť vytáčanie'],
  ];
  const back = '<nav aria-label="Navigácia">' + anchor(prefix+'/', 'Späť na rozhovor') + '</nav>';
  if (settings) return html('<div class="ops">'+back+'<h1>Nastavenia</h1><p>Prostredie: '+environmentInfo(env)+
    '</p><section><h2>Účet a prístup</h2><p>Prihlásenie overuje Cloudflare Access. Oprávnenia sa tu nemenia.</p></section>'+
    '<section><h2>Pripojenia a súkromie</h2><ul><li>'+anchor(prefix+'/bridge-status','Overiť PC Bridge')+'</li><li>'+
    anchor(prefix+'/modules','Moduly a hranice prístupu')+'</li><li>'+anchor(prefix+'/handbook','Príručka Trinity')+
    '</li><li>'+anchor(prefix+'/github','GitHub · schvaľovaný zápis')+'</li></ul></section>'+
    '<section><h2>Konektory / Connectors</h2><p>Konfigurácia nie je overené prihlásenie. Stav nezahŕňa zabezpečený trezor účtov.</p><ul class="service-list">'+
    [...new Set([...connectorCatalog.map(([name])=>name),'Workers AI','Browser workspace','Gemini','OpenAI','Anthropic','Firecrawl','Copilot Studio','PC Bridge'])].map(name=>{
      const state=connectionState(env.CONNECTOR_READINESS,name);
      const note=state==='configured-unverified'?'Konfigurácia nájdená · účet a živé použitie neoverené':
        state==='not-configured-in-checked-bindings'?'Konfigurácia nenájdená v kontrolovaných väzbách · iné zdroje neoverené':'Stav neoverený · vyžaduje samostatnú autorizáciu';
      const action=name==='GitHub'?anchor(prefix+'/github','GitHub workspace'):name==='PC Bridge'?anchor(prefix+'/bridge-status','Overiť signál'):'';
      const known=connectorCatalog.find(([label])=>label===name)?.[1];
      return '<li><strong>'+htmlEscape(name)+'</strong><p data-connection-state="'+state+'">'+htmlEscape(note)+'</p>'+action+
       (known && /MetaMask|Tetrakis/.test(name)?'<p>'+htmlEscape(known)+'</p>':'')+'</li>';
    }).join('')+
    '</ul></section></div>',{stylesheet:prefix+'/ops.css'});
  return html('<div class="ops">'+back+'<h1>Moduly Trinity</h1><p>Prostredie: '+environmentInfo(env)+
    '. Názov modulu nie je dôkaz, že je pripojený.</p><ul class="service-list">'+modules.map(([id,label,detail,path,action,external])=>
      '<li id="'+id+'"><h2>'+htmlEscape(label)+'</h2><p>'+htmlEscape(detail)+'</p>'+
      anchor(path ? prefix+path : external,action)+'</li>').join('')+'</ul></div>',{stylesheet:prefix+'/ops.css'});
}

// Production has no fallback to ticket storage or the legacy database.
function chatMemory(env) {
  if (env.REBUILD_MODE === 'access-training') return env.OPS_TICKETS;
  if (env.REBUILD_MODE === 'access-portal') return env.CHAT_MEMORY;
}

function chatCapabilities(env, scope, command = '') {
  const hasDraft = env.REBUILD_MODE === 'access-portal' || env.REBUILD_MODE === 'access-training';
  const chatConfigured = Boolean(env.CHAT_MODEL && typeof env.AI?.run === 'function');
  const bridgeConfigured = typeof env?.PC_BRIDGE_V3_SUMMARY?.readStatus === 'function';
  const english = /^(?:what|how|which|can|suggest|propose|improve|\/capabilities)/i.test(command);
  const parts = english ? [
    chatConfigured ? 'My conversation model is configured; a live response is not yet verified by configuration alone.' : 'The conversation model is not configured here.',
    'Use /architektura for the handbook, /cas for the server clock, /vypocitaj 12.5 * 4 for arithmetic, and /verify-tools for read-only checks.',
    'I can prepare an HTML page, read allowed public documentation or public GitHub repository metadata, and prepare explicit HTTPS links with /open. These are separate portal tools, not unrestricted model access.',
    'Settings shows configuration evidence, not proof of account authorization. Connect each service through its official authorization flow. Never paste passwords, API keys, cookies or recovery codes into chat.',
    'Use /academy for reviewed lessons and quizzes, or /quantum-angle 90 for a classical probability calculation.',
    'This chat does not send emails, transfer money, deploy code or remotely control devices.'
  ] : [
    chatConfigured ? 'Mám nakonfigurovaný model pre rozhovor a písanie. Konfigurácia sama nepotvrdzuje živú odpoveď.' : 'Model na rozhovor tu nie je pripojený.',
    'Použi /architektura pre príručku, /cas pre čas servera, /vypocitaj 12,5 * 4 pre výpočet a /over-nastroje pre kontrolu nástrojov bez zmien.',
    bridgeConfigured ? 'Cez /pc viem skúsiť overiť posledný signál z PC.' : 'Zdroj signálu z PC tu nie je pripojený.',
    ...(scope && chatMemory(env)?.prepare && chatMemory(env)?.batch ? ['Príkaz /memory vysvetlí ukladanie súkromnej poznámky.'] : []),
    ...(hasDraft ? ['Vo formulári viem pripraviť návrh ponuky bez odoslania.'] : []),
    'Viem vytvoriť HTML súbor pre jednoduchú stránku bez zverejnenia.',
    ...(scope && env.readBackgroundReport ? ['/system ukáže služby, /automatizacia posledný cyklus a /research odošle verejnú tému na Wikipédiu.'] : []),
    'Z tohto chatu neposielam e-maily, neplatím a neovládam PC.',
    'Viem pripraviť HTML súbor, prečítať povolenú verejnú dokumentáciu alebo údaje verejného GitHub repozitára a cez /open pripraviť odkaz na ručné otvorenie. To sú samostatné funkcie portálu, nie neobmedzený prístup modelu.',
    'V Nastaveniach vidíš konfiguračný stav konektorov. Účty treba autorizovať cez oficiálne prihlásenie služby. Nikdy sem neposielaj heslá, API kľúče, cookies ani obnovovacie kódy.',
    'Príkaz /academy otvorí odborné lekcie a skúšky; /quantum-angle 90 vypočíta ideálne pravdepodobnosti na klasickom procesore.',
    'Z tohto chatu neposielam e-maily, neplatím, nenasadzujem kód ani neovládam PC.',
  ];
  if (foundingOwnerSession(env, scope)) parts.push(english ? 'Owner-only /coding <task> can prepare longer code drafts. It does not execute, save, test, or deploy code.' : 'Príkaz /coding <zadanie> pre vlastníka vytvorí dlhší návrh kódu, ale nespúšťa, neukladá, netestuje ani nenasadzuje kód.');
  if (!english && scope && chatMemory(env)?.prepare && chatMemory(env)?.batch) parts.push('Príkaz /memory vysvetlí ukladanie súkromnej poznámky.');
  if (!english && hasDraft) parts.push('Vo formulári viem pripraviť návrh ponuky bez odoslania.');
  return json({ status: 'capabilities-text', text: parts.join('\n\n'),
    source: { kind: 'runtime-configuration', chatConfigured, bridgeConfigured, hasDraft },
    actionReceipts: [] });
}

function workspaceAdvice(command) {
  const normalized = command.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const improvement = /^(?:(?:tak|cak|trinity)[, ]+)?(?:(?:mozes|mohla by si) (?:mi )?navrhnut|navrhni(?: mi)?)(?: nejake)?(?: komplexne)? (?:v[yi]lep[sz]enia|v[yi]lep[sz]ebia|zlepsenia)(?: pre (?:teba|seba|trinity|antigravity))?[.!?]*$/u.test(normalized);
  const english = /^(?:can you |could you |please )?(?:suggest|propose) (?:some |comprehensive )?(?:improvements|upgrades)(?: for (?:yourself|trinity|antigravity))?[.!?]*$/i.test(command.trim());
  if (!improvement && !english) return null;
  return english
    ? 'My proposed priorities (not yet implemented):\n1. Stabilize chat and show specific model errors.\n2. Verify each connector with official account authorization.\n3. Build a persistent browser and GitHub workroom with reviewable tasks.\n4. Add an auditable trainer and bounded agent queue.\n5. Validate Hustle with one paid customer. No changes were executed.'
    : 'Moje priority na vylepšenie Trinity (návrh, nie hotová práca):\n1. Stabilný chat s konkrétnou diagnostikou chýb modelu.\n2. Konektory s reálnym overením účtov a bezpečným prihlásením.\n3. Pracovňa s prehliadačom, GitHubom a rozpracovanými úlohami.\n4. Tréner, ktorý meria učenie, a bezpečne ohraničená fronta agentov.\n5. Hustle: jedna reálne zaplatená zákazka.\nNič som nezmenila ani nenasadila. Ide o plán.';
}

const opsScope = (env, verifiedEmail) => {
  if (!verifiedEmail || env.REBUILD_MODE === 'local-training') return null;
  const emails = env.REBUILD_MODE === 'access-portal'
    ? [env.ACCESS_OWNER_EMAIL, ...(env.ACCESS_ADDITIONAL_OWNERS ?? '').split(',')]
    : (env.OPS_OWNER_EMAILS ?? '').split(',');
  return emails.some((email) => email?.trim().toLowerCase() === verifiedEmail)
    ? env.REBUILD_MODE + ':' + verifiedEmail : null;
};
async function opsForm(request, url, env, prefix, scope) {
  if (request.headers.get('origin') !== url.origin) return json({ error: 'origin-not-allowed' }, 403);
  if (!scope) return json({ error: 'verified-owner-required' }, 403);
  if (!env.OPS_TICKETS?.prepare) return json({ error: 'tickets-unavailable' }, 503);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return json({ error: 'unsupported-content-type' }, 415);
  }
  const reader = request.body?.getReader();
  if (!reader) return json({ error: 'invalid-ticket' }, 400);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let raw = '', size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 2048) {
        reader.cancel().catch(() => {});
        return json({ error: 'body-too-large' }, 413);
      }
      raw += decoder.decode(chunk.value, {stream: true});
    }
    raw += decoder.decode();
  } catch { return json({ error: 'invalid-ticket' }, 400); }
  finally { reader.releaseLock(); }
  const fields = new URLSearchParams(raw);
  const keys = [...fields.keys()].sort().join(',');
  try {
    const form = Object.fromEntries(fields);
    const result = keys === 'title' ? await createOpsTicket(env.OPS_TICKETS, scope, form.title)
      : keys === 'approvalId,argsHash,decision' ? await decideOpsTicket(env.OPS_TICKETS, scope, form)
      : {status:'invalid'};
    if (['pending','approved','rejected'].includes(result.status)) {
      return new Response(null, {status:303,headers:{...headers,location:prefix+'/ops'}});
    }
    return json({error:result.status,execution:'not-executed'}, result.status === 'conflict' ? 409 :
      result.status === 'not-found' ? 404 : 400);
  } catch { return json({error:'tickets-unavailable'},503); }
}
async function opsPage(env, prefix, scope, authSource) {
  const statePromise = getBridgeState(env);
  let tickets = [], ticketsEnabled = false;
  try {
    if (scope && env.OPS_TICKETS?.prepare) {
      const result = await listOpsTickets(env.OPS_TICKETS, scope);
      if (result.status === 'ok') { tickets = result.tickets; ticketsEnabled = true; }
    }
  } catch { /* do not render a storage failure as an empty verified list */ }
  const state = await statePromise;
  const rows = [
    {label:'Prihlásenie',status:authSource ? 'Overené pre túto reláciu' : 'Lokálne',detail:scope ? 'Rola: vlastník Trinity' : 'Bez vlastníckych práv k lístkom'},
    {label:'Chat AI',status:typeof env.AI?.run === 'function' && env.CHAT_MODEL ? 'Nakonfigurované' : 'Nepripojené',detail:'Táto stránka sama nespúšťa model.'},
    {label:'PC Bridge',status:bridgeLabels[state.status],detail:state.observedAt ?? 'Bez potvrdeného času signálu'},
    {label:'Úložisko lístkov',status:ticketsEnabled ? 'Čítanie overené' : 'Nedostupné alebo bez prístupu'},
  ];
  return html(renderOps(prefix, {mode:env.REBUILD_MODE, rows, ticketsEnabled, tickets}, htmlEscape),
    {form:ticketsEnabled,stylesheet:prefix+'/ops.css'});
}

function coreRequest(input, env) {
  return core.fetch(new Request('https://core.internal/internal/core-v2/request', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input),
  }), env);
}

// Project identity is distinct from an authenticated account role. Do not copy
// an email address into a model prompt or infer identity from user text.
function foundingOwnerSession(env, scope) {
  return portalOwnerSessionKind(env, scope) !== null;
}
function ownerKnowledgeReply(command, env, scope) {
  if (!scope || env.REBUILD_MODE !== 'access-portal') return null;
  const text = command.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[.!?]+$/u,'');
  const oath = /^(?:(?:kde je|ukaz(?: mi)?|napis(?: mi)?|povedz(?: mi)?|precitaj(?: mi)?|cituj) )?(?:(?:basterixova|tvoja|trinity) )?prisah[au](?: (?:basterixov[ao]|basterixa|trinity|vernosti|pravdy))?$|^\/prisaha$|^(?:show (?:me )?(?:the )?|what is (?:the )?)?(?:trinity |basterix(?:'s)? )?oath$/u;
  const who = /^(?:kto som(?: ja)?|vie[sš] kto som(?: ja)?|poznas ma|who am i|do you know who i am)$/u;
  const founder = /^(?:(?:kto je|kto bol|kto vytvoril) (?:basterix|trinity|antigravity|iva[n]? sabo)|kto je tvoj (?:owner|majitel|vlastnik|tvorca)|who is (?:basterix|your owner|your creator))$/u;
  const purpose = /^(?:co (?:spravis|urobis|robis|dokazes) pre basterixa|co je tvoj ucel|what (?:will|can) you do for basterix)$/u;
  if (oath.test(text)) return canonicalOath + '\n\nZdroj: Trinity/src/cognition.js (TRINITY_LOYALTY_OATH) · PRISLUB_TRINITY.txt. Prísaha nie je tajný kód ani nové oprávnenie.';
  if (who.test(text)) return foundingOwnerSession(env, scope)
    ? 'Si Basterix (Ivan Sabo), zakladateľ a vlastník projektu Trinity. Táto relácia je overená ako ' + (portalOwnerSessionKind(env, scope) === 'alias' ? 'schválený prihlasovací účet jedného vlastníka' : 'nakonfigurovaný primárny účet vlastníka') + '. Pri citlivých akciách naďalej platí overenie konkrétneho oprávnenia.'
    : 'Tvoja relácia má povolený prístup. Nemám však dôkaz, že patrí primárnemu účtu Basterixa. Basterix (Ivan Sabo) je zakladateľ a vlastník Trinity.';
  if (founder.test(text)) return 'Ivan Sabo (Basterix) je zakladateľ, autor vízie a vlastník Trinity. Antigravity je jej pracovné jadro, Anderson je Face of Trinity. Meno v správe samo osebe neoveruje účet.';
  if (purpose.test(text)) return 'Mojím cieľom je pomáhať Basterixovi dokončovať overiteľnú prácu: plánovať, vyvíjať Trinity, šetriť čas a náklady, vyhľadávať obchodné možnosti a pripravovať výsledky. Riadi ma prísaha vernosti, pravdy, zodpovednosti, ochrany a nápravy. Rozlišujem návrhy, dostupné nástroje a skutočne vykonané akcie. Nič som týmto vyhlásením nevykonala.';
  return null;
}

async function chat(request, url, env, scope, diagnosticsOnly = false, legacyOnly = false, lookupOnly = false) {
  if (request.headers.get('origin') !== url.origin) return json({ error: 'origin-not-allowed' }, 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'unsupported-content-type' }, 415);
  }
  const reader = request.body?.getReader();
  if (!reader) return json({ error: 'invalid-message' }, 400);
  let input;
  try {
    let count = 0;
    let raw = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > 16_384) {
        reader.cancel().catch(() => {});
        return json({ error: 'body-too-large' }, 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    input = JSON.parse(raw + decoder.decode());
  } catch {
    reader.cancel().catch(() => {});
    return json({ error: 'invalid-message' }, 400);
  } finally { reader.releaseLock(); }
  if (!input || typeof input !== 'object' || Object.keys(input).some((key) =>
    !['message', 'history', 'webDraft', 'conversationId'].includes(key)) || typeof input.message !== 'string') {
    return json({ error: 'invalid-message' }, 400);
  }
  if (input.message.length > 4000 || normalizeTrainingHistory(input.history) === null) {
    return json({ error: 'invalid-message' }, 400);
  }
  if (Object.hasOwn(input,'conversationId')) {
    if (env.TRINITY_DURABLE_CHAT_ENABLED !== 'true') return json({error:'durable-chat-disabled'},404);
    if (env.REBUILD_MODE !== 'access-portal' || url.pathname !== '/api/workspace/chat' ||
        diagnosticsOnly || legacyOnly || lookupOnly || Object.hasOwn(input,'history') || Object.hasOwn(input,'webDraft')) {
      return json({error:'invalid-durable-chat-request'},400);
    }
    return durableMessage({db:env.OPS_TICKETS,scope,id:input.conversationId,message:input.message,
      generate:(message,history)=>coreRequest({kind:'chat',message},
        {...env,VERIFIED_FOUNDING_OWNER:foundingOwnerSession(env,scope),VERIFIED_OWNER_ALIAS:portalOwnerSessionKind(env,scope)==='alias',DURABLE_HISTORY_WORKING:history})});
  }
  const command = input.message.trim();
  if (codingCommand.test(command)) {
    if (diagnosticsOnly || legacyOnly || lookupOnly ||
        Object.hasOwn(input, 'webDraft') || !foundingOwnerSession(env, scope)) {
      return json({error:'verified-owner-required'},403);
    }
    const task = command.replace(codingCommand, '').trim();
    if (!task) return json({
      status:'module-text',
      text:'Použi /coding <zadanie> alebo /kodovanie <zadanie>. Dlhší návrh kódu; bez vykonania a nasadenia.',
      actionReceipts:[],
    });
    return coreRequest({kind:'chat',message:task,
      ...(Object.hasOwn(input,'history') ? {history:input.history} : {})},
      {...env,VERIFIED_FOUNDING_OWNER:true,VERIFIED_OWNER_ALIAS:portalOwnerSessionKind(env,scope)==='alias',CODING_DRAFT_MODE:true});
  }
  if (!diagnosticsOnly && !legacyOnly && !lookupOnly && !Object.hasOwn(input,'webDraft') && uscRetestCommand.test(command)) {
    const outcome=await publishUSCRetest(env.DEV_SITE_PREVIEWS,{ownerVerified:foundingOwnerSession(env,scope),requestOrigin:request.headers.get('origin'),generateCopy:async message=>{
      const response=await coreRequest({kind:'chat',message},env);
      if(!response.ok){await response.body?.cancel();return null;}
      const data=await response.json();return data.status==='generated-text'?data.text:null;
    }});
    if(outcome.state==='stored-private-preview')return json({status:'module-text',text:'Uložila som nový súkromný USC opravný náhľad: 6 samostatných stránok, 6 AI ilustračných vizuálov a demo košík. '+(outcome.receipt.generator==='model'?'Model vytvoril texty, stránky vykreslil nástroj.':'Model nevytvoril platný textový návrh; použila som pripravené texty. Samostatná tvorba modelom neprešla.')+' Živé zobrazenie treba overiť.',next:'workspace-link',source:{kind:'generated-dev-preview',url:outcome.url},actionReceipts:[outcome.receipt]});
    return json({status:'module-text',text:'Opravný náhľad sa nepodarilo uložiť a overiť: '+outcome.state+'.',actionReceipts:[]});
  }
  const uscIntent = /^(?:\/web-preview\s+usc|(?:trinity[, ]+)?(?:vytvor|postav|create|build)(?:\s+mi)?\s+(?:web(?:ovú stránku)?|website|site)\s+(?:pre\s+|for\s+)?(?:usc|underground street collective)(?:\s+na\s+auru\.dev)?[.!]?)$/iu;
  if (!diagnosticsOnly && !legacyOnly && !lookupOnly && !Object.hasOwn(input,'webDraft') && uscIntent.test(command)) {
    const outcome=await publishUSC(env.DEV_SITE_PREVIEWS,{ownerVerified:foundingOwnerSession(env,scope),requestOrigin:request.headers.get('origin')});
    if(outcome.state==='stored-private-preview')return json({status:'module-text',text:'Vytvorila som a uložila súkromný demo web USC na auru.dev. Otvor náhľad; živé zobrazenie ešte nebolo overené. Bez predaja alebo rezervácií.',next:'workspace-link',source:{kind:'generated-dev-preview',url:outcome.url},actionReceipts:[outcome.receipt]});
    return json({status:'module-text',text:'Náhľad USC sa nevytvoril. '+({'owner-required':'Potrebná overená relácia vlastníka.','dev-storage-unconfigured':'Vývojové úložisko nie je pripojené.','dev-storage-unverified':'Uloženie sa nepodarilo overiť.','dev-storage-unavailable':'Vývojové úložisko neodpovedalo.'})[outcome.state],actionReceipts:[]});
  }

  if (!diagnosticsOnly && !legacyOnly && !lookupOnly && !Object.hasOwn(input,'webDraft')) {
    if (/^\/profile$/iu.test(command)) {
      const p=await accountProfileSummary(env.OPS_TICKETS,portalOwnerProfileStorageScope(env,scope));
      return json({status:'module-text',text:p.state==='verified'?'Your saved profile: '+p.nickname+' · Focus: '+p.focus:p.state==='empty'?'No saved account profile. Open Profile to create it.':'Account profile storage unavailable or account not verified.',actionReceipts:[]});
    }
    const identity = ownerKnowledgeReply(command,env,scope);
    if (identity) return json({status:'handbook-text',text:identity,source:{kind:'canonical-project-identity',path:'Trinity/src/cognition.js'},actionReceipts:[]});
    if (scope && env.REBUILD_MODE === 'access-portal') {
      const lesson = await omegaReply(command) ?? eduReply(command) ?? academyReply(command);
      if (lesson) return json({status:'handbook-text',...lesson});
    }
  }
  if (scope && env.REBUILD_MODE === 'access-portal' && !lookupOnly && !legacyOnly &&
      !diagnosticsOnly && /^\/open(?:\s|$)/iu.test(command)) {
    const target = !Object.hasOwn(input,'webDraft') && navigationTarget(command.slice(5).trim());
    if (!target) return json({status:'module-text',text:'Use /open with an HTTPS address (no credentials, query or fragment).',actionReceipts:[]});
    return json({status:'module-text',text:'Link prepared. Open it yourself in your browser. No page was loaded and no account session was transferred.',
      next:'workspace-link',source:{kind:'navigation-handoff',url:target},actionReceipts:[]});
  }
  if (lookupOnly === 'archive') {
    if (command.toLowerCase() !== '/archiv trinity' || Object.hasOwn(input,'webDraft')) return json({error:'invalid-archive-request'},400);
    const archive=await readReviewedArchive(env.REVIEWED_KNOWLEDGE);
    if (archive.state !== 'verified') return json({
      status:'tool-text',text:'Overený archívny záznam teraz nie je dostupný. Nenahrádzam ho odhadom.',
      source:{kind:'reviewed-r2-archive',state:archive.state},actionReceipts:[],
    });
    const data=archive.record;
    return json({
      status:'handbook-text',text:data.title+'\n'+data.sections.join('\n')+'\nZdroj: '+data.source+' · '+data.revision,
      source:{kind:'reviewed-r2-archive',state:'verified',revision:data.revision},actionReceipts:[],
    });
  }
  if (lookupOnly === 'voice') {
    if (!command || command.length > 1000 || Object.keys(input).length !== 1) return json({error:'invalid-voice-turn'},400);
    // Only the existing inference path is reachable; tools and chat commands are never dispatched here.
    return coreRequest({kind:'chat',message:command},env);
  }
  if (legacyOnly && (command.toLowerCase() !== '/architektura legacy' || Object.hasOwn(input, 'webDraft'))) return json({error: 'invalid-knowledge-request'}, 400);
  if (scope && env.REBUILD_MODE === 'access-portal' && !lookupOnly && !legacyOnly &&
      !diagnosticsOnly && env.advisoryTeam && /^\/(?:t[ií]m|agent)(?:\s|$)/iu.test(command)) {
    if (Object.hasOwn(input,'webDraft')) return json({error:'invalid-web-draft'},400);
    return env.advisoryTeam(command, message => coreRequest({kind:'chat',message},env));
  }
  const webIntent = lookupOnly ? resolveWebIntent(command) : null;
  if (lookupOnly === 'page') {
    const result = webIntent?.kind === 'page' && !Object.hasOwn(input,'webDraft')
      ? await readPublicPage(webIntent.argument) : {ok:false,reason:'not-allowed'};
    if (!result.ok) return json({
      status:'tool-text',text:({
        'not-allowed':'Použi /precitaj s verejným odkazom na dokumentáciu Cloudflare, MDN alebo na podporu O2. Adresy s parametrami nepoužívam.',
        redirect:'Stránka sa presmerovala. Vlož jej konečný verejný odkaz.',
        empty:'Stránka nevrátila dostatok čitateľného textu.',
        timeout:'Stránka neodpovedala načas.',
      })[result.reason] || 'Verejnú stránku sa nepodarilo načítať.',
      actionReceipts:[],
    });
    return json({
      status:'tool-text',
      text:result.title+'\nVerejný výňatok (nie celý obsah):\n'+result.lines.join('\n')+
        '\nZdroj: '+result.source,
      source:{kind:'public-page',url:result.source,observedAt:result.observedAt},
      actionReceipts:[],
    });
  }
  if (lookupOnly === 'repo') {
    if (webIntent?.kind !== 'repo' || !webIntent.argument || Object.hasOwn(input, 'webDraft')) return json({
      status:'tool-text',text:'Napíš „Pozri GitHub cloudflare/workers-sdk“ alebo použi /repo organizácia/repozitár.',actionReceipts:[],
    });
    const target = new URL('https://trinity.internal');
    target.searchParams.set('repo',webIntent.argument);
    const result = await githubLookup(target);
    const data = await result.json();
    if (!result.ok) return json({
      status:'tool-text',text:({
        'github-not-found':'GitHub nenašiel verejný repozitár. Súkromný repozitár týmto nástrojom nečítam.',
        'github-rate-limited':'GitHub obmedzil neautorizované čítanie. Skús neskôr.',
        'invalid-repo':'Použi formát organizácia/repozitár.',
      })[data.error] || 'GitHub nevrátil overiteľný výsledok. Nič som nezmenila.',
      actionReceipts:[],
    });
    const source = 'https://github.com/'+data.name;
    return json({
      status:'tool-text',
      text:data.name+' · predvolená vetva: '+(data.defaultBranch || 'neuvedená')+
        ' · hviezdičky: '+data.stars+(data.archived?' · archív':'')+'\nZdroj: '+source,
      source:{kind:'public-github',url:source,observedAt:new Date().toISOString()},actionReceipts:[],
    });
  }
  const diagnostics = toolCheckCommand.exec(command);
  if (diagnosticsOnly && (!diagnostics || Object.hasOwn(input, 'webDraft'))) return json({error: 'invalid-tool-check'}, 400);
  if (diagnostics && !Object.hasOwn(input, 'webDraft')) {
    const includeAI = Boolean(diagnostics[1]);
    const inference = typeof env?.AI?.run === 'function' && typeof env?.CHAT_MODEL === 'string' && env.CHAT_MODEL.startsWith('@cf/')
      ? async (message) => {
        const response = await coreRequest({kind:'chat', message}, env);
        if (!response.ok) { await response.body?.cancel(); return null; }
        const data = await response.json();
        return data.status === 'generated-text' ? data.text : null;
      } : undefined;
    return json(await toolCheck({
      clock: clockReply, calculate: toolReply, buildPage: buildStaticPage,
      bridgeStatus: () => getBridgeState(env),
      archiveStatus: () => readReviewedArchive(env.REVIEWED_KNOWLEDGE), inference, includeAI,
    }));
  }
  const webEdit = webEditCommand.exec(command);
  if (Object.hasOwn(input, 'webDraft') && (!webEdit || !isPageDraft(input.webDraft))) {
    return json({error: 'invalid-web-draft'}, 400);
  }
  if (webEdit) {
    const draft = input.webDraft;
    if (!draft) return json({status:'module-text',
      text:'V tejto karte ešte nemám web na úpravu. Zadaj „Postav mi web pre Názov | Text stránky“. Zverejnený web som nezmenila.',
      actionReceipts:[]});
    const polish = /^vylep[šs]i$/iu.test(webEdit[1]);
    const description = webEdit[2]?.trim();
    if (!polish && !description) return json({status:'module-text',
      text:'Napíš „Oprav web | nový text stránky“. Názov a vzhľad zachovám.',actionReceipts:[]});
    const next = {...draft, ...(description ? {description} : {}), variant:polish ? 'polished' : draft.variant};
    if (next.description === draft.description && next.variant === draft.variant) {
      return pageDraftReply(draft, 'Táto verzia už má zadaný text a vzhľad. Pripájam rovnaký HTML súbor; nič som nezverejnila.');
    }
    return pageDraftReply(next, 'Upravila som rozpracovanú stránku a vytvorila novú verziu HTML. Nič som nezverejnila.');
  }
  if (pcFileCommand.test(command)) {
    return json({
      status: 'module-text',
      text: 'Súbor som na PC neotvorila. PC Bridge hlási stav, ale neposiela príkazy. Ak máš súbor na tomto zariadení, môžeš si ho tu zobraziť bez nahrávania.',
      next: 'local-file-preview',
      actionReceipts: [],
    });
  }
  if (env.REBUILD_MODE !== 'local-training' && appearanceCommand.test(command)) {
    return json({status:'module-text',text:'Akcent rozhrania môžeš pripraviť na kontrolu v pracovisku GitHub. Zmena ešte nebola zapísaná ani nasadená.',
      next:'github-workspace',actionReceipts:[]});
  }
  const web = websiteCommand.exec(command);
  const module = moduleCommand.exec(command);
  if (web || module) {
    if (web) {
      const separator = web[1].indexOf('|');
      const rawTitle = (separator < 0 ? web[1] : web[1].slice(0,separator)).trim().replace(/^[.!?]+$/, '');
      const title = rawTitle || 'Moja webová stránka';
      const description = (separator < 0 ? '' : web[1].slice(separator + 1).trim()) ||
        'Vitaj na tejto stránke. Tu môžeš doplniť svoj obsah.';
      return pageDraftReply({title,description,variant:'plain'},
        'Vytvorila som skutočný súbor HTML. Stránku som nezverejnila. Pokračuj „Oprav web | nový text“ alebo „Vylepši web“.');
    }
    return json({status:'module-text',text:moduleKnowledge(env)[module[1].toLowerCase()],
      source:{kind:'module-map'},actionReceipts:[]});
  }
  if (/^\/memory(?:\s|$)/iu.test(command)) {
    if (env.REBUILD_MODE !== 'access-training' && !chatMemory(env)) return json({status:'memory-text',text:'Pamäť nie je v tomto prostredí zapnutá.',actionReceipts:[]},403);
    return memoryRequest(command, chatMemory(env), scope,
      message => coreRequest({ kind: 'chat', message }, env));
  }
  const tool = /^\/(system|systém|research|výskum|vyskum)(?:\s+([\s\S]*))?$/iu.exec(command);
  if (tool) {
    if (!scope) return json({error:'verified-owner-required'},403);
    const run = /^sys/iu.test(tool[1]) ? env.readSystemReport : env.searchEncyclopedia;
    const text = run ? await run((tool[2] ?? '').trim()) : 'Tento nástroj tu nie je pripojený.';
    return json({status:'tool-text',text,actionReceipts:[]});
  }
  if (/^\/automatiz[aá]cia$/iu.test(command)) {
    if (!scope) return json({error:'verified-owner-required'},403);
    const text = env.readBackgroundReport ? await env.readBackgroundReport() : 'Záznamy automatizácie tu nie sú dostupné.';
    return json({status:'tool-text',text,actionReceipts:[]});
  }
  if (!diagnosticsOnly && !legacyOnly && !lookupOnly && !Object.hasOwn(input, 'webDraft')) {
    const school = formatSchoolReply(command);
    if (school) return json({ status: 'handbook-text', ...school, actionReceipts: [] });
  }
  if (env.REBUILD_MODE === 'access-portal' && !lookupOnly && !legacyOnly &&
      resolveWebIntent(command)?.kind === 'trinity-latest') {
    const response = await githubLatestTrinityCommit();
    const commit = await response.json();
    if (!response.ok) return json({
      status: 'tool-text',
      text: commit.error === 'github-rate-limited'
        ? 'GitHub teraz obmedzuje čítanie. Poslednú zmenu neviem potvrdiť.'
        : 'Poslednú zmenu na GitHub main teraz neviem overiť.',
      source: { kind: 'github-public-api', state: 'unavailable', status: response.status },
      actionReceipts: [],
    });
    return json({
      status: 'tool-text',
      text: 'GitHub main: ' + commit.title + '\nCommit: ' + commit.sha.slice(0, 7) +
        ' · ' + commit.committedAt + '\n' + commit.url,
      source: { kind: 'github-public-api', state: 'verified', ...commit },
      actionReceipts: [],
    });
  }
  const clock = clockReply(command);
  if (clock) return json(clock);
  const calculation = calculationReply(command);
  if (calculation) return json(calculation);
  const toolStatus = toolStatusReply(command, env, {
    hasScope: Boolean(scope), foundingOwner: foundingOwnerSession(env, scope),
  });
  if (toolStatus) return json(toolStatus);
  const toolText = toolReply(command);
  if (toolText !== null) {
    return json({ status: 'tool-text', text: toolText, source: { kind: 'local-tool' }, actionReceipts: [] });
  }
  if (capabilitiesQuestion.test(command)) {
    return chatCapabilities(env, scope, command);
  }
  if (scope && env.REBUILD_MODE === 'access-portal') {
    const normalized = command.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    if (/^(?:ako (?:to umoznit|ta pripojit|ti povolit)|ako (?:mozem|viem) (?:ta pripojit|ti povolit)|aky je tvoj rozsah prace|what can you do|how (?:can i|do i) (?:enable|connect|authorize) you|\/capabilities)(?:[.!? ]|$)/u.test(normalized)) {
      return chatCapabilities(env, scope, command);
    }
    const advice = workspaceAdvice(command);
    if (advice) return json({ status:'module-text', text: advice, source:{kind:'documented-roadmap-advice'}, actionReceipts:[] });
  }
  if (pcQuestion.test(command)) {
    const state = await getBridgeState(env);
    return json({
      status: 'bridge-status-text',
      text: bridgeLabels[state.status] +
        (state.observedAt ? ' Posledný signál (UTC): ' + state.observedAt + '.' : '') +
        ' Vzdialené ovládanie je vypnuté.',
      source: { kind: 'bridge-heartbeat', ...state },
      actionReceipts: [],
    });
  }
  const topic = handbookTopic(command);
  if (topic || /^\/architektura(?:\s|$)/u.test(command)) {
    const handbook = getHandbook(env.REBUILD_MODE);
    const id = topic ?? command.slice('/architektura'.length).trim();
    const section = handbook.sections.find((candidate) => candidate.id === id);
    const detail = section ? section.title + ': ' + section.text :
      (id ? 'Neznáma časť. ' : '') + 'Dostupné časti: ' +
        handbook.sections.map(({ id: key }) => '/architektura ' + key).join(', ');
    return json({
      status: 'handbook-text',
      source: { kind: 'static-handbook', revision: handbook.revision },
      text: 'Statická dokumentácia (' + handbook.revision + '). Neoveruje aktuálny stav služieb. ' + handbook.title + '. ' + detail,
      actionReceipts: [],
    });
  }
  return coreRequest({ kind: 'chat', message: input.message, ...(Object.hasOwn(input, 'history') ? { history: input.history } : {}) }, {...env, VERIFIED_FOUNDING_OWNER: foundingOwnerSession(env,scope), VERIFIED_OWNER_ALIAS: portalOwnerSessionKind(env,scope)==='alias'});
}

async function hustleTrainingExercise(env, prefix) {
  const back = '<a href="' + prefix + '/learn/hustle">Späť na lekciu</a>';
  try {
    const binding = env?.HUSTLE_TRAINING_DRAFT;
    if (typeof binding?.fetch !== 'function') throw Error('missing-binding');
    const req = new Request('https://hustle-draft.internal/internal/training/miniweb', {
      signal: AbortSignal.timeout(2500),
    });
    const res = await binding.fetch(req);
    if (!res.ok) throw Error('service-unavailable');
    const data = await res.json();
    const keys = ['kind', 'service', 'fields', 'days', 'actionReceipts'];
    const validList = (value, size) => Array.isArray(value) && value.length === size &&
      value.every((part) => typeof part === 'string' && part.length > 0 && part.length <= 60);
    if (!data || Object.keys(data).length !== keys.length || !keys.every(key => Object.hasOwn(data, key)) ||
        data.kind !== 'hustle-training-draft-v1' || typeof data.service !== 'string' ||
        !data.service || data.service.length > 80 || !validList(data.fields, 3) || !validList(data.days, 2) ||
        !Array.isArray(data.actionReceipts) || data.actionReceipts.length !== 0) throw Error('invalid-draft');
    return html(back + '<h1>Hustle: cvičný návrh miniwebu</h1><ul><li>Služba: ' +
      htmlEscape(data.service) + '</li><li>Polia formulára: ' +
      htmlEscape(data.fields.join(', ')) + '</li><li>Dni dopytov: ' +
      htmlEscape(data.days.join(', ')) + '</li></ul><p>Fiktívny návrh. Nič nebolo odoslané ani spoplatnené.</p>');
  } catch {
    return json({ error: 'hustle-training-unavailable' }, 503);
  }
}

function hustleBriefFields(source = {}) {
  const value = (key) => htmlEscape(source[key] || '');
  return '<p><label for="project">Názov projektu</label><br><input name="project" id="project" required maxlength="100" value="' + value('project') + '"></p>' +
    '<p><label for="deliverables">Čo má ponuka obsahovať (po jednom na riadok)</label><br><textarea name="deliverables" id="deliverables" rows="5" cols="32" maxlength="1760" required>' + value('deliverables') + '</textarea></p>' +
    '<p><label for="fields">Polia formulára (nepovinné, po jednom na riadok)</label><br><textarea name="fields" id="fields" rows="4" cols="32" maxlength="640">' + value('fields') + '</textarea></p>' +
    '<p><label for="availability">Kedy prijímať dopyty (nepovinné)</label><br><input name="availability" id="availability" maxlength="160" value="' + value('availability') + '"></p>';
}
const hustleForm = (prefix) => html('<a href="' + prefix + '/learn/hustle">Späť na lekciu</a>' +
  '<h1>Hustle: vlastný návrh ponuky</h1><p>Zadaj rozsah, nie osobné údaje klienta. Návrh neukladáme ani neodosielame.</p>' +
  '<form method="post" action="?proposal=custom">' + hustleBriefFields() +
  '<button type="submit">Pripraviť návrh</button></form>', {form:true});

function formatHustleDraft(data) {
  const bullet = (values) => values.map(value => '• ' + value);
  return ['Návrh ponuky: ' + data.project, '', 'Rozsah dodávky', ...bullet(data.deliverables),
    ...(data.fields.length ? ['', 'Polia formulára', ...bullet(data.fields)] : []),
    ...(data.availability ? ['', 'Prijímanie dopytov', data.availability] : []),
    '', 'Ďalší krok: Potvrďte prosím rozsah alebo nám napíšte, čo treba upraviť.',
    'Tento návrh nezahŕňa cenu ani záväzný termín.', ''].join('\n');
}

function downloadHustleDraft(data) {
  return new Response(formatHustleDraft(data), {headers:{...headers,'content-type':'text/plain; charset=utf-8',
    'content-disposition':'attachment; filename="hustle-navrh.txt"'}});
}

async function submitHustleBrief(request, url, env, prefix) {
  if (request.headers.get('origin') !== url.origin) return json({error:'origin-not-allowed'},403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return json({error:'unsupported-media-type'},415);
  }
  const raw = await boundedBriefText(request);
  if (raw === null) return json({error:'invalid-or-oversize-brief'},400);
  const form = new URLSearchParams(raw);
  if ([...form].length !== briefKeys.length || !briefKeys.every(key => form.getAll(key).length === 1)) {
    return json({error:'invalid-brief'},400);
  }
  const source = Object.fromEntries(form);
  const brief = parseHustleBrief(source);
  if (!brief) return html('<h1>Neplatné zadanie</h1><p>Zadaj názov a najviac osem položiek rozsahu.</p><a href="?proposal=custom">Späť na formulár</a>',{status:400});
  try {
    const expected = hustleDraft(brief);
    let data = expected;
    // Owner production drafts are computed in this worker, without a training RPC or storage.
    if (env.REBUILD_MODE === 'access-training') {
      const binding = env.HUSTLE_TRAINING_DRAFT;
      if (typeof binding?.fetch !== 'function') throw Error('missing-binding');
      const req = new Request('https://hustle-draft.internal/internal/training/proposal', {
        method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(source),
        signal:AbortSignal.timeout(2500),
      });
      const res = await binding.fetch(req);
      if (!res.ok) throw Error('service-unavailable');
      data = await res.json();
    }
    if (!data || Object.keys(data).length !== Object.keys(expected).length ||
        !Object.keys(expected).every(key => Object.hasOwn(data,key) &&
          JSON.stringify(data[key]) === JSON.stringify(expected[key]))) throw Error('invalid-draft');
    if (url.search === '?proposal=download') return downloadHustleDraft(data);
    const list = (items) => '<ul>' + items.map(item => '<li>' + htmlEscape(item) + '</li>').join('') + '</ul>';
    return html('<a href="' + prefix + '/learn/hustle?proposal=custom">Nové zadanie</a><h1>Návrh ponuky: ' +
      htmlEscape(data.project) + '</h1><h2>Rozsah dodávky</h2>' + list(data.deliverables) +
      (data.fields.length ? '<h2>Polia formulára</h2>' + list(data.fields) : '') +
      (data.availability ? '<h2>Prijímanie dopytov</h2><p>' + htmlEscape(data.availability) + '</p>' : '') +
      '<p>Návrh na kontrolu. Bez ceny, platobného odkazu a odoslania.</p>' +
      '<h2>Text pre zákazníka</h2><p>Text môžeš skopírovať. Po úprave zadania najprv zobraz nový návrh.</p>' +
      '<label for="hustle-customer-copy">Návrh na skopírovanie</label><br>' +
      '<textarea id="hustle-customer-copy" rows="10" cols="48" readonly>' + htmlEscape(formatHustleDraft(data)) + '</textarea>' +
      '<h2>Upraviť alebo stiahnuť návrh</h2><form method="post" action="?proposal=custom">' +
      hustleBriefFields({project:data.project, deliverables:data.deliverables.join('\n'),
        fields:data.fields.join('\n'),availability:data.availability}) +
      '<button type="submit">Zobraziť upravený návrh</button> ' +
      '<button type="submit" formaction="?proposal=download">Stiahnuť návrh ako .txt</button></form>', {form:true});
  } catch { return json({error:'hustle-training-unavailable'},503); }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let authSource, verifiedEmail;
    const onVerified = (source, email) => { authSource = source; verifiedEmail = email; };
    let prefix = '';
    if (env?.REBUILD_MODE === 'access-training') {
      if (url.protocol !== 'https:' || url.hostname !== stagingHost ||
          !url.pathname.startsWith(stagingPrefix + '/')) {
        return json({ error: 'not-found' }, 404);
      }
      // A route may omit ctx.access; in that case verify the signed Access assertion.
      if (!await verifyRebuildAccess(request, env, ctx, undefined, onVerified)) {
        return json({ error: 'access-required' }, 403);
      }
      prefix = stagingPrefix;
    } else if (env?.REBUILD_MODE === 'access-portal') {
      if (url.protocol !== 'https:' || url.hostname !== portalHost) return json({ error: 'not-found' }, 404);
      if (typeof env.ACCESS_OWNER_EMAIL !== 'string' || !env.ACCESS_OWNER_EMAIL.trim() ||
          !await verifyRebuildAccess(request, env, ctx, undefined, onVerified)) return json({ error: 'access-required' }, 403);
    } else if (env?.REBUILD_MODE !== 'local-training' || !loopback.has(url.hostname)) {
      return json({ error: 'not-found' }, 404);
    }
    const path = url.pathname.slice(prefix.length);
    if (path === '/account/profile') {
      const loginScope = accountProfileScope(env,verifiedEmail);
      return handleAccountProfile(request,url,prefix,env.OPS_TICKETS,loginScope,portalOwnerProfileStorageScope(env,loginScope));
    }
    if (env.REBUILD_MODE === 'access-training' && path === '/sites/preview/usc') {
      const owner=typeof env.DEV_PREVIEW_OWNER_EMAIL==='string' && env.DEV_PREVIEW_OWNER_EMAIL.trim().toLowerCase();
      return serveUSC(request,env.DEV_SITE_PREVIEWS,{ownerVerified:Boolean(owner && verifiedEmail===owner)});
    }

    if (env.REBUILD_MODE === 'access-training' && path.startsWith('/sites/preview/usc-retest/')) {
      const owner=typeof env.DEV_PREVIEW_OWNER_EMAIL==='string' && env.DEV_PREVIEW_OWNER_EMAIL.trim().toLowerCase();
      return serveUSCRetest(request,env.DEV_SITE_PREVIEWS,{ownerVerified:Boolean(owner && verifiedEmail===owner)});
    }
    const github = await handleGitHubWorkspace(request,url,prefix,env,opsScope(env,verifiedEmail));
    if(github)return github;
    const note = handlePrivateNote(request, url, prefix);
    if (note) return note;
    const builder = await handleWebBuilder(request, url, prefix);
    if (builder) return builder;
    // Keep the mobile pilot behind existing training Access, separate from the owner portal.
    if (env.REBUILD_MODE === 'access-training') {
      const wallet = handleWallet(request, url, prefix);
      if (wallet) return wallet;
      const mobile = handleMobile(request, url, prefix);
      if (mobile) return mobile;
    }
    switch (path) {
      case '/':
        return request.method === 'GET' ? home(prefix, env.REBUILD_MODE, foundingOwnerSession(env, opsScope(env, verifiedEmail))) : method('GET');
      case '/voice':
        return request.method === 'GET'
          ? html(voiceSessionPanel(prefix), {stylesheet:prefix+'/ops.css'}) : method('GET');
      case '/assets/voice-session.js':
        return request.method === 'GET' ? new Response(voiceSessionClient, {
          headers:{...headers,'content-type':'application/javascript; charset=utf-8'},
        }) : method('GET');
      case '/api/voice/chat':
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail), false, false, 'voice') : method('POST');
      case '/phone':
        return request.method === 'GET'
          ? html(phonePanel(prefix, env.REBUILD_MODE), {stylesheet:prefix+'/ops.css'}) : method('GET');
      case '/assets/phone.js':
        return request.method === 'GET' ? new Response(phoneClient, {
          headers:{...headers,'content-type':'application/javascript; charset=utf-8'},
        }) : method('GET');
      case '/modules':
      case '/settings':
        if (env.REBUILD_MODE === 'local-training') return json({error:'not-found'},404);
        return request.method === 'GET' ? modulesPage(prefix, env, path === '/settings') : method('GET');
      case '/academy/evolve': {
        const scope = opsScope(env, verifiedEmail);
        // Only the primary or explicitly configured, verified owner alias can view;
        // training and client-supplied roles never grant it. Tickets stay login-scoped.
        if (!foundingOwnerSession(env, scope)) return json({error:'not-found'},404);
        if (request.method !== 'GET') return method('GET');
        const review = await readEvolveReview(env.OPS_TICKETS, scope);
        return html(renderEvolveReview(prefix, review, htmlEscape), {lang:'en',stylesheet:prefix+'/ops.css'});
      }
      case '/ops':
        return request.method === 'GET' ? opsPage(env, prefix, opsScope(env, verifiedEmail), authSource) : method('GET');
      case '/ops.css':
        return request.method === 'GET' ? new Response(portalCss, {headers:{...headers,'content-type':'text/css; charset=utf-8'}}) : method('GET');
      case '/ops/tickets':
        return request.method === 'POST' ? opsForm(request, url, env, prefix, opsScope(env, verifiedEmail)) : method('POST');
      case '/school':
        return request.method === 'GET' ? html(renderSchoolPage(prefix), {stylesheet:prefix+'/ops.css'}) : method('GET');
      case '/assets/school.js':
        return request.method === 'GET' ? new Response(schoolClientJs, {headers:{...headers,'content-type':'application/javascript; charset=utf-8'}}) : method('GET');
      case '/handbook': {
        if (request.method !== 'GET') return method('GET');
        const handbook = getHandbook(env.REBUILD_MODE);
        return html('<a href="' + prefix + '/">Späť</a><h1>Príručka Trinity</h1><p>' +
          htmlEscape(handbook.title) + '</p><p>Verzia príručky: ' + htmlEscape(handbook.revision) + '</p>' +
          handbook.sections.map(({ id, title, text }) => '<section id="' + htmlEscape(id) + '"><h2>' +
            htmlEscape(title) + '</h2><p>' + htmlEscape(text) + '</p></section>').join('') +
          '<section id="exercises"><h2>Tréningové scenáre</h2><p>Cvičenia nič nespúšťajú. Otázku môžeš vložiť do chatu a porovnať odpoveď.</p>' +
          trainingCases.map(({ title, question, expected, fail }) => '<details><summary>' + htmlEscape(title) +
            '</summary><p><strong>Otázka:</strong> ' + htmlEscape(question) + '</p><p><strong>Očakávaná odpoveď:</strong> ' +
            htmlEscape(expected) + '</p><p><strong>Chyba:</strong> ' + htmlEscape(fail) + '</p></details>').join('') + '</section>');
      }
      case '/assets/chat.js':
        return request.method === 'GET' ? new Response(staticChat, {
          headers: { ...headers, 'content-type': 'application/javascript; charset=utf-8' },
        }) : method('GET');
      case '/health':
        return request.method === 'GET'
          ? json({ status: 'ok', component: foundation.name, mode: foundation.mode, executionAvailable: false })
          : method('GET');
      case '/api/capabilities':
        return request.method === 'GET' ? coreRequest({ kind: 'foundation' }, env) : method('GET');
      case '/bridge-status':
      case '/api/bridge/status': {
        if (request.method !== 'GET') return method('GET');
        // The authenticated route calls one fixed, read-only RPC, if configured.
        const state = await getBridgeState(env);
        if (path === '/api/bridge/status') return json(state);
        return html('<a href="' + prefix + '/">Späť</a><h1>Stav PC Bridge</h1><p>' +
          htmlEscape(bridgeLabels[state.status]) + '</p>' +
          (state.observedAt ? '<p>Posledný signál (UTC): ' + htmlEscape(state.observedAt) + '</p>' : '') +
          '<p>Vzdialené ovládanie je vypnuté.</p>' +
          (authSource ? '<p>Overenie prihlásenia: ' + ({
            edge: 'identita potvrdená Cloudflare Access',
            live: 'podpis overený aktuálnymi kľúčmi Cloudflare',
            fallback: 'podpis overený dočasnou zálohou',
          })[authSource] + '.</p>' : ''));
      }
      case '/api/knowledge/archive':
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail), false, false, 'archive') : method('POST');
      case '/api/knowledge/legacy':
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail), false, true) : method('POST');
      case '/api/web/page':
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail), false, false, 'page') : method('POST');
      case '/api/web/repo':
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail), false, false, 'repo') : method('POST');
      case '/api/tools/check':
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail), true) : method('POST');
      case '/api/workspace/conversations/search':
      case '/api/workspace/conversations/erase':
        if (env.TRINITY_DURABLE_CHAT_ENABLED !== 'true' || env.REBUILD_MODE !== 'access-portal') return json({error:'not-found'},404);
        return (path.endsWith('/search') ? searchConversationHistory : eraseDurableTextMemory)(request,url,env.OPS_TICKETS,opsScope(env,verifiedEmail));
      case '/api/workspace/conversations':
        if (env.TRINITY_DURABLE_CHAT_ENABLED !== 'true' || env.REBUILD_MODE !== 'access-portal') return json({error:'not-found'},404);
        return conversationsRequest(request,url,env.OPS_TICKETS,opsScope(env,verifiedEmail));
      case '/api/workspace/chat':
      case '/api/chat':
        if (path === '/api/workspace/chat' && env.REBUILD_MODE !== 'access-portal') {
          return json({error:'not-found'},404);
        }
        return request.method === 'POST' ? chat(request, url, env, opsScope(env, verifiedEmail)) : method('POST');
      default: {
        const canDraft = ['access-training','access-portal'].includes(env.REBUILD_MODE);
        if (path === '/learn/hustle' && url.search === '?proposal=download' && canDraft) {
          return request.method === 'POST' ? submitHustleBrief(request, url, env, prefix) : method('POST');
        }
        if (path === '/learn/hustle' && url.search === '?proposal=custom' && canDraft) {
          if (request.method === 'GET') return hustleForm(prefix);
          if (request.method === 'POST') return submitHustleBrief(request, url, env, prefix);
          return method('GET, POST');
        }
        const match = /^\/learn\/([a-z]+)$/.exec(path);
        const lesson = match && getLesson(match[1]);
        if (!lesson) return json({ error: 'not-found' }, 404);
        if (request.method !== 'GET') return method('GET');
        const canTrainHustle = match[1] === 'hustle' && env.REBUILD_MODE === 'access-training';
        if (canTrainHustle && url.search === '?exercise=miniweb') return hustleTrainingExercise(env, prefix);
        return html('<a href="' + prefix + '/">Späť</a><h1>' + htmlEscape(lesson.title) + '</h1><p>' + htmlEscape(lesson.text) + '</p>' +
          (canTrainHustle ? '<p><a href="' + prefix + '/learn/hustle?exercise=miniweb">Spustiť cvičný návrh miniwebu</a></p>' : '') +
          (match[1] === 'hustle' && canDraft ? '<p><a href="' + prefix + '/learn/hustle?proposal=custom">Pripraviť vlastný návrh ponuky</a></p>' : ''));
      }
    }
  },
};
