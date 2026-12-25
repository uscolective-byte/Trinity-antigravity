import { rebuildAcademyCatalog } from './rebuild-academy-catalog.mjs';
import { OMEGA_CATALOG } from '../../packages/trinity-v2/src/lib/academy-omega-catalog.mjs';
import { OMEGA_MODULES } from '../../packages/trinity-v2/src/lib/academy-omega.mjs';
import {
  SCHOOL_DOMAINS,
  SELF_IMPROVEMENT_RULES,
  SOURCED_IMPROVEMENT_SYLLABUS,
  planRoboticsTask,
} from './curriculum/self-improvement.mjs';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

export const schoolClientJs = `
(() => {
  const KEY = 'trinity.school-training.v1';
  const form = document.querySelector('#school-add-form');
  const list = document.querySelector('#school-custom-list');
  const filter = document.querySelector('#school-domain-filter');
  const status = document.querySelector('#school-form-status');
  const exportBtn = document.querySelector('#school-export-json');
  const clearBtn = document.querySelector('#school-clear-all');
  if (!form || !list) return;

  const load = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  const save = (items) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items.slice(0, 200)));
      return true;
    } catch {
      return false;
    }
  };

  const safeHttps = (raw) => {
    if (!raw) return '';
    try {
      const u = new URL(raw.trim());
      return (u.protocol === 'https:' && !u.username && !u.password) ? u.href : '';
    } catch {
      return '';
    }
  };

  const render = () => {
    const selected = filter ? filter.value : 'all';
    const items = load().filter((item) => selected === 'all' || item.domain === selected);
    if (typeof list.replaceChildren === 'function') list.replaceChildren();
    else list.textContent = '';

    if (!items.length) {
      const empty = document.createElement('li');
      empty.className = 'hint';
      empty.textContent = 'Zatiaľ tu nie sú žiadne vlastné témy pre zvolený filter. Pridaj prvú cez formulár vyššie.';
      list.append(empty);
      return;
    }

    for (const item of items) {
      const li = document.createElement('li');
      const head = document.createElement('strong');
      head.textContent = '[' + item.domain + '] ' + item.title;
      const meta = document.createElement('p');
      meta.className = 'hint';
      meta.textContent = 'Stav: ' + (item.status || 'proposed') + ' · approvalRequired=true · autoDeploy=false · ' + (item.createdAt || '');
      const notes = document.createElement('p');
      notes.textContent = item.notes || '';
      li.append(head, meta, notes);

      if (item.verificationTest) {
        const testLine = document.createElement('p');
        testLine.className = 'hint';
        testLine.textContent = 'Overovací test: ' + item.verificationTest;
        li.append(testLine);
      }

      if (item.sourceUrl) {
        const safe = safeHttps(item.sourceUrl);
        if (safe) {
          const link = document.createElement('a');
          link.href = safe;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = 'Zdroj ↗';
          li.append(link);
        }
      }

      const actions = document.createElement('div');
      actions.className = 'actions';
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn';
      del.textContent = 'Odstrániť';
      del.addEventListener('click', () => {
        const next = load().filter((x) => x.id !== item.id);
        save(next);
        render();
      });
      actions.append(del);
      li.append(actions);
      list.append(li);
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = (document.querySelector('#school-title')?.value || '').trim();
    const domain = (document.querySelector('#school-domain')?.value || 'coding').trim();
    const sourceRaw = (document.querySelector('#school-source')?.value || '').trim();
    const notes = (document.querySelector('#school-notes')?.value || '').trim();
    const verificationTest = (document.querySelector('#school-verify')?.value || '').trim();

    if (!title || !notes) {
      if (status) status.textContent = 'Vyplň názov témy aj popis, čo sa má Trinity naučiť.';
      return;
    }
    if (sourceRaw && !safeHttps(sourceRaw)) {
      if (status) status.textContent = 'Zdrojová adresa musí byť platná HTTPS URL bez prihlasovacích údajov.';
      return;
    }
    const items = load();
    items.unshift({
      id: 'lesson-' + Date.now(),
      domain,
      title: title.slice(0, 140),
      notes: notes.slice(0, 2000),
      sourceUrl: sourceRaw ? safeHttps(sourceRaw) : '',
      verificationTest: verificationTest.slice(0, 400),
      status: 'proposed',
      approvalRequired: true,
      autoDeploy: false,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
    });
    const ok = save(items);
    if (ok) {
      form.reset();
      if (status) status.textContent = 'Téma uložená lokálne v tomto prehliadači (status=proposed, žiadny auto-deploy).';
      render();
    } else if (status) {
      status.textContent = 'Prehliadač neumožnil uložiť dáta do localStorage.';
    }
  });

  filter?.addEventListener('change', render);
  exportBtn?.addEventListener('click', () => {
    const data = JSON.stringify({ exportedAt: new Date().toISOString(), items: load() }, null, 2);
    const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'trinity-school-lessons.json';
    a.click();
  });
  clearBtn?.addEventListener('click', () => {
    if (save([])) {
      render();
      if (status) status.textContent = 'Vlastný zoznam tém bol vymazaný.';
    }
  });

  render();
})();
`;

export function renderSchoolPage(prefix = '') {
  const sampleRobotPlan = planRoboticsTask({ goal: 'Bezpečná simulácia manipulácie (pick-and-place)' });
  const syllabusHtml = SOURCED_IMPROVEMENT_SYLLABUS.map((item) => `
    <li>
      <strong>[${esc(item.domain)}] ${esc(item.title)}</strong>
      <p>${esc(item.proposedChange)}</p>
      <p class="hint"><strong>Problém:</strong> ${esc(item.problem)}</p>
      <p class="hint"><strong>Prínos:</strong> ${esc(item.expectedGain)} · <strong>Riziko:</strong> ${esc(item.risk)}</p>
      <p class="hint"><strong>Overovací test:</strong> ${esc(item.verificationTest)}</p>
      <p class="hint">Stav: <code>${esc(item.status)}</code> · <code>approvalRequired=${item.approvalRequired}</code> · <code>autoDeploy=${item.autoDeploy}</code> · <a href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Zdroj ↗</a></p>
    </li>`).join('');

  const rulesHtml = SELF_IMPROVEMENT_RULES.map((rule) => `<li>${esc(rule)}</li>`).join('');
  const robotStagesHtml = sampleRobotPlan.stages
    .map((s) => `<li><strong>${s.step}. ${esc(s.name)}</strong> (<code>${esc(s.owner)}</code>) — stav: <code>${esc(s.status)}</code></li>`)
    .join('');
  const domainOptions = SCHOOL_DOMAINS
    .map((d) => `<option value="${esc(d)}">${esc(d)}</option>`)
    .join('');

  return `<div class="ops">
  <nav class="switch-nav" aria-label="Navigácia Školy">
    <a href="${esc(prefix)}/workspace">← Späť do Workspace</a>
    <a href="${esc(prefix)}/handbook">Príručka Trinity</a>
    <a href="${esc(prefix)}/ops">Prevádzka a schvaľovanie</a>
  </nav>
  <h1>Škola &amp; Tréning Trinity</h1>
  <section class="switch-card"><h2>EDU · 48 lessons</h2><p>Four existing educational tracks · 480 planned minutes. No verified completions.</p>
  ${[...new Set(rebuildAcademyCatalog().lessons.map(l=>l.track))].map(track=>`<details><summary>${esc(track)}</summary><ul>${rebuildAcademyCatalog().lessons.filter(l=>l.track===track).map(l=>`<li><code>/academy edu ${esc(l.id)}</code> · ${esc(l.title)}</li>`).join('')}</ul></details>`).join('')}
  </section>
  <section class="switch-card"><h2>Academy Ω · 50 advanced exercises</h2>
  <p>Choose an exercise by copying its command into Workspace chat. Selection only; no automatic inference, schedule, or score.</p>
  <p><code>/academy omega daily</code> · Five proposed exercises, existing quotas unchanged.</p>
  ${Object.entries(OMEGA_MODULES).map(([m,title])=>`<details><summary>${esc(title)}</summary><ul>${OMEGA_CATALOG.filter(x=>x.id.startsWith(m)).map(x=>`<li><code>/academy omega ${esc(x.id)}</code> · ${esc(x.task)}</li>`).join('')}</ul></details>`).join('')}
  </section>
  <p>Centrálne miesto pre všetky dáta školy, pravidlá uvažovania (metafyzika, kódovanie, robotika, psychológia) a tvoje vlastné témy, ktoré sa má Trinity učiť.</p>

  <section class="switch-card">
    <h2>1. Pridať novú tému / lekciu pre Trinity</h2>
    <p class="hint">Vlastné témy sa ukladajú bezpečne v tomto prehliadači (<code>localStorage</code>) s možnosťou exportu do JSON. Každý návrh ostáva <code>proposed</code> bez automatického nasadenia.</p>
    <form id="school-add-form">
      <label for="school-title">Názov témy / vylepšenia
        <input id="school-title" type="text" required maxlength="140" placeholder="napr. Lepšie plánovanie trajektórie MoveIt 2">
      </label>
      <label for="school-domain">Oblasť
        <select id="school-domain">${domainOptions}</select>
      </label>
      <label for="school-source">HTTPS zdroj (voliteľné)
        <input id="school-source" type="url" maxlength="512" placeholder="https://...">
      </label>
      <label for="school-notes">Čo sa má Trinity naučiť / navrhovaná zmena
        <textarea id="school-notes" rows="4" required maxlength="2000" placeholder="Napíš zadanie, pravidlá, fakty alebo nápad na vylepšenie…"></textarea>
      </label>
      <label for="school-verify">Ako sa to overí (test / dôkaz)
        <input id="school-verify" type="text" maxlength="400" placeholder="napr. node --test a kontrola v simulácii">
      </label>
      <div class="actions">
        <button type="submit" class="btn primary">Pridať do Školy</button>
        <button type="button" class="btn" id="school-export-json">Exportovať JSON</button>
        <button type="button" class="btn" id="school-clear-all">Vymazať zoznam</button>
      </div>
      <p id="school-form-status" class="hint" role="status" aria-live="polite"></p>
    </form>
  </section>

  <section class="switch-card">
    <h2>2. Tvoje pridané témy a poznámky</h2>
    <label for="school-domain-filter">Filter podľa oblasti
      <select id="school-domain-filter">
        <option value="all">Všetky oblasti</option>
        ${domainOptions}
      </select>
    </label>
    <ul class="service-list" id="school-custom-list"></ul>
  </section>

  <section class="switch-card">
    <h2>3. Overený webový sylabus a návrhy vylepšení (december 2026)</h2>
    <ul class="service-list">${syllabusHtml}</ul>
  </section>

  <section class="switch-card">
    <h2>4. Pravidlá uvažovania (metafyzika, kódovanie, robotika)</h2>
    <ol>${rulesHtml}</ol>
    <p class="hint">Stupnica dôkazu: <code>Designed ≠ Built ≠ Deployed ≠ Verified</code>.</p>
  </section>

  <section class="switch-card">
    <h2>5. Linka robotického plánovania (bez priameho riadenia motorov LLM)</h2>
    <p class="hint">Architektúra: <code>${esc(sampleRobotPlan.architecture)}</code> · <code>directLlmMotorControl=${sampleRobotPlan.directLlmMotorControl}</code></p>
    <ol>${robotStagesHtml}</ol>
    <p class="hint">V chate použi: <code>/skola</code>, <code>/robotika &lt;cieľ&gt;</code>, <code>/metafyzika</code>, <code>/academy</code>.</p>
  </section>
</div>
<script src="${esc(prefix)}/assets/school.js" defer></script>`;
}
