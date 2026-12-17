import { themeAccent } from './rebuild-theme.mjs';

export const portalCss = `
:root{color-scheme:dark;--bg:#0b0f19;--card:#111827;--inset:#0e1523;--line:#28344b;--muted:#aab8cf;--text:#eef3ff;--accent:#aabaff;--hot:#b9c6ff;--ink:#131b3d;--radius:18px;--theme-accent:${themeAccent};font:16px/1.5 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;color:var(--text);background:var(--bg);min-height:100vh}
body:has(.workspace),body:has(.ops){background:radial-gradient(ellipse at 82% 0%,#1b2546 0,transparent 37%),var(--bg)}
h1,h2,h3,p{margin:0}a{color:var(--accent);text-underline-offset:.2em}
button,textarea,input{font:inherit;color:inherit}button{cursor:pointer}button:disabled{cursor:wait;opacity:.65}
button,input,textarea,summary,a{-webkit-tap-highlight-color:transparent}
:focus-visible{outline:2px solid #c6d1ff;outline-offset:3px}
.workspace{min-height:100svh;display:grid;grid-template-columns:215px minmax(0,1fr)}
.rail{padding:18px 13px;background:#11141c;border-right:1px solid #252b3a}
.brand{display:flex;align-items:center;gap:8px;font-weight:800;color:var(--text);text-decoration:none;padding:5px 5px 13px;font-size:1.04rem}
.brand-mark{color:var(--accent);font-size:1.45rem}.brand-mini{font-size:.67rem;color:var(--muted);margin-left:auto}
.rail-label,.eyebrow{font-size:.72rem;text-transform:uppercase;letter-spacing:.11em;color:var(--muted);font-weight:750}
.rail-label{margin:12px 8px 7px}.rail nav{display:grid;gap:3px}
.rail nav>a,.rail summary{padding:8px 9px;border-radius:8px;text-decoration:none;color:var(--text);min-height:44px}
.rail nav>a:hover,.rail summary:hover,.rail nav>a[aria-current]{background:#222a42;color:#e4ebff}
.rail details ul{margin:.4rem 0;padding-left:1.4rem}
.surface{min-width:0;background:radial-gradient(ellipse at 53% 0%,#1b213a 0,transparent 58%)}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:17px clamp(13px,3vw,34px);color:var(--muted);font-size:.83rem}
.stage{max-width:780px;padding:clamp(23px,7vh,74px) clamp(13px,4vw,27px) 25px;margin:auto;min-width:0}
.mode-pill{border-radius:999px;border:1px solid #52618a;padding:5px 10px;color:#d7e0ff;font-size:.73rem;font-weight:700;white-space:nowrap}
.welcome{text-align:center;margin:0 auto 22px}
.welcome h1{font-size:clamp(2rem,4.7vw,3.8rem);letter-spacing:-.06em;line-height:1.09}
.welcome p,.hint,.side-card p,.ops section>p{color:var(--muted)}
.welcome p{margin-top:9px}
.orb{display:grid;place-items:center;position:relative;width:52px;height:52px;border:1px solid var(--theme-accent);border-radius:50%;margin:0 auto 13px;background:#1f2949;color:#cad5ff;font-size:1.5rem;box-shadow:0 0 25px #788dff31}
.orb::before{content:"";position:absolute;inset:5px;border:1px solid #475887;border-radius:50%}
.conversation{display:grid;gap:12px;margin-bottom:12px}
.turns{display:grid;gap:12px}
.turn{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--inset);overflow-wrap:anywhere;white-space:pre-wrap;min-width:0}
.turn.is-user{margin-left:clamp(0px,5vw,44px);background:#202a47}
.turn b{display:block;color:#d4deff;font-size:.76rem;letter-spacing:.02em;margin-bottom:3px}
#result:empty,#turns:empty{display:none}
.composer{border:1px solid #4a5573;border-radius:20px;background:#181c28;box-shadow:0 12px 55px #07091466;padding:13px;display:grid;gap:8px}
.composer label{font-size:.8rem;color:var(--muted);font-weight:700}
.composer textarea{border:0;width:100%;background:transparent;color:var(--text);resize:vertical;min-height:72px;max-height:300px;padding:5px;scroll-margin-block:12vh}
.ops input[type=text]{min-width:0;width:100%;border:1px solid #465572;background:var(--inset);border-radius:12px;padding:11px 12px}
.composer textarea::placeholder{color:#b6bdd5}.actions{display:flex;align-items:center;flex-wrap:wrap;gap:7px}.hint{font-size:.78rem}
.btn,.ops button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 12px;border:1px solid #526184;border-radius:10px;background:#1a253c;color:var(--text);font-weight:650;text-align:center;text-decoration:none}
.btn:hover,.ops button:hover{background:#28385b}
.btn.primary,.ops button[value=approved],.ops button[type=submit]{background:var(--hot);color:var(--ink);border-color:transparent}
.actions .primary{margin-left:auto}.mode-note{margin-top:9px;text-align:center}.quick{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:12px}
.quick .btn{font-size:.82rem;background:transparent}
.side-card{padding:10px 0;display:grid;gap:6px;max-width:580px;margin:9px auto 0}
.side-card h2{font-size:.9rem}.side-card p,.side-card a{font-size:.84rem}
.side-card [data-state=recent-signal]{color:#a5ead0}.side-card [data-state=stale-signal]{color:#f3d09a}
.service-list{display:grid;gap:12px;list-style:none;padding:0}
.service-list li{border:1px solid var(--line);border-radius:12px;padding:14px}
.service-list p{margin:6px 0;color:var(--muted)}
.ops{max-width:1050px;margin:0 auto;padding:24px clamp(14px,4vw,36px) 45px}
.ops nav{margin-bottom:18px}.ops section{margin-top:16px;padding:clamp(14px,3vw,22px)}
.ops h2{font-size:1.18rem;margin-bottom:9px}.ops ol,.ops ul{padding-inline-start:1.35rem}
.ops li{margin-block:8px;overflow-wrap:anywhere}
.ops form{display:flex;flex-wrap:wrap;align-items:end;gap:9px;margin-block:12px}
.ops label{min-width:0;max-width:100%;flex:1 1 14rem}.ops code{overflow-wrap:anywhere;color:#d4deff}
.ops summary{cursor:pointer}
.ops pre.github-preview{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--line);border-radius:8px;padding:8px}
.ops textarea,.ops select{color:inherit;background:var(--inset);border:1px solid #465572;border-radius:8px;display:block;width:100%;padding:8px}
@media(max-width:720px){.workspace{grid-template-columns:minmax(0,1fr);align-content:start}.rail{padding:8px 10px;border-right:none;border-bottom:1px solid #252b3a}.brand{padding:3px 4px 6px}.rail-label{display:none}.rail nav{display:flex;flex-wrap:wrap;gap:2px}.rail nav>a,.rail summary{font-size:.84rem;padding:8px}.stage{padding-top:23px}.top{padding:10px 13px}}
@media(max-width:370px){.composer{padding:9px}.actions .btn{padding-inline:7px}.actions .primary{margin-left:0}}
@media(prefers-reduced-motion:no-preference){.btn,.rail a{transition:background-color .15s ease}}
`;

export function renderPortal(prefix, mode, lessons, escape) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const label = production ? 'Produkcia' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : link('/modules', 'Moduly') + link('/ops', 'Stav služieb') + link('/settings', 'Nastavenia');
  const shortlinks = local ? '' : link('/web-builder', 'Vytvoriť web', ' class="btn"') +
    link('/learn/hustle?proposal=custom', 'Hustle', ' class="btn"') +
    link('/modules#wallet', 'Wallet', ' class="btn"') + link('/modules#encrypted', 'Šifrované správy', ' class="btn"');
  return `<div class="workspace">
  <aside class="rail" aria-label="Pracovný priestor">
    ${link('/', '<span class="brand-mark" aria-hidden="true">✦</span> Trinity <span class="brand-mini">U.S.C.</span>', ' class="brand"')}
    <p class="rail-label">Pracovný priestor</p>
    <nav aria-label="Hlavná navigácia">
      ${link('/', 'Rozhovor', ' aria-current="page"')}${ownerLinks}
      ${link('/bridge-status', 'Podrobný stav PC')}${link('/handbook', 'Príručka Trinity')}
      ${mode === 'access-training' ? link('/mobile/', 'Mobilný pilot') : ''}
      <details><summary>Lekcie a katalóg</summary><ul>${lessons.map(({id,title}) => '<li>' + link('/learn/' + id, escape(title)) + '</li>').join('')}</ul>${link('/api/capabilities', 'Katalóg nástrojov')}</details>
    </nav>
  </aside>
  <div class="surface">
    <header class="top"><span>Trinity / Asistent</span><span class="mode-pill">${label}</span></header>
    <section class="stage" aria-labelledby="workspace-title">
      <div class="welcome" id="welcome"><span class="orb" aria-hidden="true">✦</span>
      <h1 id="workspace-title">S čím ti pomôžem?</h1>
      <p>${local ? 'Lokálny tréning bez starej pamäte.' : 'Rozhovor, stav služieb a nástroje na jednom mieste.'}</p></div>
      <div class="conversation">
        <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
        <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
      </div>
      <form class="composer" id="chat">
        <label for="message">Správa</label>
        <textarea id="message" rows="3" required maxlength="4000" placeholder="Napíš, čo potrebuješ…" aria-describedby="chat-privacy"></textarea>
        <div class="actions">
          ${local ? '' : link('/modules#search','Hľadať · nepripojené',' class="btn"') + link('/modules','Nástroje',' class="btn"')}
          <button class="btn" type="button" id="check-pc">Overiť PC</button>
          <button class="btn" type="button" id="clear-chat">Vymazať kontext</button>
          <button class="btn primary" type="submit">Odoslať ↑</button>
        </div>
      </form>
      <section class="side-card" aria-label="Hlas Trinity">
        <h2>Hlas Trinity</h2>
        <label for="voice-language">Jazyk diktovania a prehrávania</label>
        <select id="voice-language"><option value="sk-SK">Slovenčina</option><option value="en-GB">English</option></select>
        <div class="actions">
          <button class="btn" type="button" id="voice-dictate" aria-describedby="voice-privacy">Diktovať</button>
          <button class="btn" type="button" id="voice-play" disabled>Prečítať odpoveď</button>
        </div>
        <p id="voice-privacy" class="hint">Diktovanie spracúva prehliadač a môže použiť svoju hlasovú službu. Do chatu odošleš len text, až keď to potvrdíš. Výber nemení jazyk textového chatu.</p>
        <p id="voice-status" role="status" aria-live="polite"></p>
      </section>
      <p class="hint mode-note" id="chat-privacy">Na ďalšiu odpoveď sa používa kontext posledných troch výmen z tejto karty.</p>
      <div class="quick">${shortlinks}</div>
      <section class="side-card"><h2>PC Bridge</h2>
        <p id="pc-summary" aria-live="polite">Stav zatiaľ neoverený.</p>
      </section>
    </section>
  </div>
</div><script src="${prefix}/assets/chat.js" defer></script>`;
}
