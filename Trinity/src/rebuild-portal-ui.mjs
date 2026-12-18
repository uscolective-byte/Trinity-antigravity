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

/* Switchboard: set a request beside its output and place the tool rack beneath both. */
.switchboard{--canvas:#101321;--plate:#1a2035;--paper:#f6eeff;--paper-ink:#251938;--line:#434d72;--muted:#c4cce1;--text:#f7f3ff;--action:#ffc96e;--accent:#d9c8ff;--key:#e1d2ff;min-height:100svh;background:var(--canvas);color:var(--text);padding:0 clamp(12px,4vw,48px) 32px}
.switchboard .switch-header{max-width:1260px;margin:auto;border-bottom:1px solid var(--line);min-height:62px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0}
.switch-id{display:flex;align-items:center;gap:9px;color:var(--text);text-decoration:none;font-weight:850;font-size:1.04rem;letter-spacing:-.03em;min-height:44px}
.switch-mark{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:1px solid var(--key);font:800 .85rem ui-monospace,monospace;color:var(--key)}
.switch-mode{padding:5px 8px;border:1px dashed #7b85a8;color:var(--muted);font:700 .72rem/1.35 ui-monospace,monospace}
.switch-nav{display:flex;flex-wrap:wrap;gap:5px}
.switch-nav a{color:var(--muted);font-size:.83rem;padding:10px 6px;min-height:44px;text-decoration:none}
.switch-nav a:hover,.switch-nav a:focus-visible{color:var(--text);text-decoration:underline}
.switch-main{max-width:1260px;margin:auto}
.switch-intro{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:clamp(12px,3vw,34px);padding:clamp(13px,3vw,31px) 0}
.switch-wordmark{font:900 clamp(2.05rem,5vw,4.7rem)/.87 system-ui,sans-serif;letter-spacing:-.085em}
.switch-title{color:var(--key);font:750 clamp(.75rem,1.35vw,.96rem)/1.4 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.1em}
.switch-intro p{font-size:.86rem;color:var(--muted);margin:3px 0 0}
.switch-pair{display:grid;grid-template-columns:minmax(0,1.03fr) minmax(0,1fr);gap:clamp(9px,1.7vw,22px);align-items:start}
.switch-card{min-width:0;border:1px solid var(--line);border-radius:4px;background:var(--plate)}
.switch-card-head{display:flex;align-items:center;gap:9px;min-height:44px;padding:8px 12px;border-bottom:1px solid var(--line)}
.switch-num{font:700 .72rem ui-monospace,monospace;letter-spacing:.08em;color:var(--key);padding:4px 6px;border:1px solid currentColor}
.switch-card-head h2{font-size:.93rem;font-weight:800}
.switchboard .composer{margin:0;padding:12px;border:0;border-radius:0;background:transparent;box-shadow:none}
.switchboard .composer label{color:var(--muted)}
.switchboard .composer textarea{border:1px solid #68749a;border-radius:4px;background:#111628;padding:10px;min-height:112px}
.switchboard .composer textarea::placeholder{color:#c3bdd5}
.switchboard .composer .actions{gap:6px;flex-wrap:wrap}
.switchboard .btn{border:1px solid #68749a;border-radius:4px;background:#262e49;color:var(--text);min-height:44px;font-size:.81rem;padding:7px 9px}
.switchboard .btn:hover{background:#374268}
.switchboard .btn.primary{border:1px solid transparent;background:var(--action);color:#281900;font-weight:850;margin-left:auto}
.switchboard .btn.primary:hover{background:#ffd995}
.switchboard .composer .hint{color:var(--muted);font-size:.76rem}
#compose-status:empty{display:none}.switchboard #compose-status:not(:empty){border-left:2px solid var(--action);padding-left:7px}
.switch-output{background:var(--paper);color:var(--paper-ink);border-color:#d6c9e8;min-height:233px}
.switch-output .switch-card-head{border-color:#af9dc5;background:#ebdfff}
.switch-output .switch-num{color:#5d3982}
.switch-output .conversation{padding:10px 12px;margin:0;gap:6px}
.switch-output .turns{gap:7px}.switch-output .turn,.switch-output .turn.is-user{border-radius:4px;border-color:#c3addc;color:#261a38;background:#fff9ff;margin-left:0}
.switch-output .turn.is-user{background:#eadcf8}.switch-output .turn b,.switch-output a{color:#583880}
.switch-output .switch-empty{display:none;padding:6px 0;color:#68597d;font-size:.84rem}
.switch-output:has(#result:empty):has(#turns:empty) .switch-empty{display:block}
.switch-rack{margin-top:15px}
.switch-rack .switch-card-head{position:relative}
.switch-rack-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;padding:10px}
.switch-lane{border:1px solid #4f5b84;background:#151b30;min-width:0;padding:10px;display:grid;gap:5px;align-content:start}
.switch-lane h3{margin:0 0 3px;color:var(--key);font:800 .76rem ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
.switch-lane .btn{justify-content:flex-start;text-align:left;overflow-wrap:anywhere}
.switch-lane .switch-module{align-items:flex-start;display:flex;flex-direction:column;justify-content:center;line-height:1.2}
.switch-lane .switch-module small{display:block;color:var(--muted);font-size:.7rem;font-weight:480;margin-top:3px}
.switch-fold{margin-top:13px;border:1px solid var(--line);border-radius:4px;padding:4px 10px 9px;background:#171d31}
.switch-fold summary{min-height:44px;padding-block:10px;cursor:pointer;font-size:.83rem;color:var(--muted)}
.switch-fold p{color:var(--muted);margin:4px 0;font-size:.82rem}
.switch-fold .status-note{color:var(--action)}
.switch-misc{margin:8px 0;display:flex;flex-wrap:wrap;gap:6px}
.switchboard :focus-visible{outline:2px solid var(--action);outline-offset:3px}.switch-output :focus-visible{outline-color:#603390}
.phone-panel [hidden]{display:none!important}.phone-panel #phone-target{display:block;width:min(100%,23rem);margin-block:8px;padding:10px;font:inherit;color:inherit;background:var(--inset);border:1px solid var(--line);border-radius:8px}
@media(max-width:760px){.switch-header{flex-wrap:wrap}.switch-nav{width:100%}.switchboard .switch-header{gap:0}.switch-intro p{display:none}.switch-pair{grid-template-columns:minmax(0,1fr)}.switch-output{min-height:94px}.switchboard .composer textarea{min-height:82px}.switch-rack-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:400px){.switch-lane:last-child{grid-column:1/-1}.switchboard .composer .actions .btn{padding-inline:7px}.switch-nav a{padding:10px 3px}.switchboard .composer .actions .btn.primary{margin-left:auto}}

`;

export function renderPortal(prefix, mode, lessons, escape) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const label = production ? 'Produkcia' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : link('/modules', 'Moduly') + link('/ops', 'Prevádzka') + link('/settings', 'Nastavenia');
  const prompt = (value, label) => '<button class="btn" type="button" data-compose="' + escape(value) + '">' + escape(label) + '</button>';
  const moduleLink = (href, title, detail) => link(href, escape(title) + '<small>' + escape(detail) + '</small>', ' class="switch-module btn"');
  return `<div class="switchboard">
    <header class="switch-header">
      ${link('/', '<span class="switch-mark" aria-hidden="true">T</span> Trinity', ' class="switch-id" aria-current="page"')}
      <span class="switch-mode">${label}</span>
      <nav class="switch-nav" aria-label="Hlavná navigácia">
        <a href="#nastroje">Nástroje</a>${ownerLinks}${link('/handbook', 'Príručka Trinity')}
        ${mode === 'access-training' ? link('/mobile/', 'Mobilný pilot') : ''}
      </nav>
    </header>
    <div class="switch-main">
      <header class="switch-intro">
        <h1 class="switch-wordmark" id="workspace-title">Spojovňa</h1>
        <div><div class="switch-title">Zadanie → Výsledok</div><p>${local ? 'Lokálny tréning bez starej pamäte.' : 'Pracovný pult Trinity: píš, overuj a tvor na jednom mieste.'}</p></div>
      </header>
      ${local && lessons.length ? '<details class="switch-fold"><summary>Lekcie</summary><ul>'+lessons.map(({id,title}) => '<li>' + link('/learn/' + id, escape(title)) + '</li>').join('')+'</ul></details>' : ''}
      <div class="switch-pair">
        <section class="switch-card" aria-labelledby="input-title">
          <div class="switch-card-head"><span class="switch-num" aria-hidden="true">01</span><h2 id="input-title">Vstup</h2></div>
          <form class="composer" id="chat">
            <label for="message">Zadanie</label>
            <textarea id="message" rows="3" required maxlength="4000" placeholder="Napríklad: Vytvor web pre moju dielňu…" aria-describedby="chat-privacy"></textarea>
            <div class="actions">
              <button class="btn" type="button" id="check-pc">Overiť PC</button>
              <button class="btn" type="button" id="clear-chat">Vymazať kontext</button>
              <button class="btn primary" type="submit">Odoslať →</button>
            </div>
            <p class="hint" id="chat-privacy">Chat používa posledné tri výmeny z tejto karty. Skratky sa samy neodosielajú.</p>
            <p class="hint" id="compose-status" role="status"></p>
          </form>
        </section>
        <section class="switch-card switch-output" aria-labelledby="output-title">
          <div class="switch-card-head"><span class="switch-num" aria-hidden="true">02</span><h2 id="output-title">Výstup a história</h2></div>
          <div class="conversation">
            <p class="switch-empty">Po odoslaní sa tu zobrazí odpoveď alebo výsledok nástroja.</p>
            <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
            <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
          </div>
        </section>
      </div>
      <section class="switch-card switch-rack" id="nastroje" aria-labelledby="rack-title">
        <div class="switch-card-head"><span class="switch-num" aria-hidden="true">03</span><h2 id="rack-title">Pripoj nástroj</h2></div>
        <div class="switch-rack-grid" aria-label="Rýchly prístup k nástrojom">
          <section class="switch-lane"><h3>Overiť</h3>
            ${prompt('/over-nastroje','Overiť nástroje')}
            ${prompt('/cas','Čas servera')}
            ${prompt('/vypocitaj ','Kalkulačka')}
          </section>
          <section class="switch-lane"><h3>Čítať</h3>
            ${prompt('/architektura legacy','Pôvodná Trinity')}
            ${prompt('/archiv trinity','Historický archív')}
            ${prompt('/repo cloudflare/workers-sdk','Verejný GitHub')}
            ${prompt('/precitaj https://developers.cloudflare.com/workers/','Verejná stránka')}
          </section>
          <section class="switch-lane"><h3>Vytvoriť</h3>
            ${moduleLink('/web-builder','Web Builder','Vytvorí HTML')}
            ${local ? '' : moduleLink('/learn/hustle?proposal=custom','Hustle','Návrh ponuky')}
            ${moduleLink('/private-note/','Súkromná poznámka','Šifruje v zariadení')}
          </section>
        </div>
      </section>
      <details class="switch-fold">
        <summary>Prevádzka a doplnkové ovládanie</summary>
        <p class="status-note" id="pc-summary" aria-live="polite">Stav zatiaľ neoverený.</p>
        <p>Signál z PC nepotvrdzuje možnosť spúšťať príkazy. Súkromná poznámka šifruje text v zariadení; nejde o chat.</p>
        <div class="switch-misc">
          ${link('/bridge-status','Podrobný stav PC',' class="btn"')}
          ${link('/phone','Telefón a SIM',' class="btn"')}
          ${link('/voice','Hlasový rozhovor',' class="btn"')}
        </div>
        <section class="side-card" aria-label="Hlas Trinity">
          <h2>Hlas Trinity</h2>
          <label for="voice-language">Jazyk diktovania a prehrávania</label>
          <select id="voice-language"><option value="sk-SK">Slovenčina</option><option value="en-GB">English</option></select>
          <div class="actions">
            <button class="btn" type="button" id="voice-dictate" aria-describedby="voice-privacy">Diktovať</button>
            <button class="btn" type="button" id="voice-play" disabled>Prečítať odpoveď</button>
          </div>
          <p id="voice-privacy" class="hint">Diktovanie spracúva prehliadač a môže použiť svoju hlasovú službu. Do chatu odošleš len text, až keď to potvrdíš.</p>
          <p id="voice-status" role="status" aria-live="polite"></p>
        </section>
      </details>
    </div>
</div><script src="${prefix}/assets/chat.js" defer></script>`;
}
