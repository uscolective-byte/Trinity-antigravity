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

/* Signal Room, scoped to the logged-in home so operational forms retain their styles. */
.signal-room{--bg:#0d0e0c;--card:#171913;--inset:#10130d;--line:#393d2c;--muted:#b7bcaa;--text:#f4f4e9;--signal:#ddff78;--hot:var(--signal);--ink:#13180d;--accent:var(--signal);--amber:#f7c97e;--radius:12px;grid-template-columns:192px minmax(0,1fr);background:var(--bg);color:var(--text);min-height:100svh}
.signal-room .rail{background:#12140f;border-color:var(--line);padding:21px 12px;min-width:0}
.signal-room .brand{gap:11px;padding:2px 6px 21px;letter-spacing:-.03em}.signal-room .brand-mark{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border:1px solid var(--signal);background:var(--signal);color:var(--ink);border-radius:8px;font-size:1.15rem}
.signal-room .brand-mini{font:700 .62rem ui-monospace,monospace;letter-spacing:.1em;color:var(--muted)}
.signal-room .rail-label,.signal-room .eyebrow,.signal-room .panel-kicker{font:700 .69rem/1.5 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase}
.signal-room .rail nav>a,.signal-room .rail summary{display:flex;align-items:center;padding:10px 9px;min-height:44px}
.signal-room .rail nav>a:hover,.signal-room .rail summary:hover,.signal-room .rail nav>a[aria-current]{background:#2c3620;color:var(--signal)}
.signal-room .surface{background:radial-gradient(ellipse at 70% -5%,#2c3220 0,transparent 58%),var(--bg)}
.signal-room .top{padding:16px clamp(14px,3vw,34px);border-bottom:1px solid var(--line);min-height:62px;gap:8px}
.signal-room .top strong{color:var(--text);font-size:.84rem;letter-spacing:.02em}
.signal-room .mode-pill{border-color:var(--line);color:var(--signal);background:#222a18;border-radius:4px;padding:5px 8px;font:700 .72rem/1.4 ui-monospace,monospace}
.signal-body{max-width:1390px;margin:auto;padding:clamp(17px,3vw,42px);display:grid;gap:clamp(17px,2.4vw,36px);grid-template-columns:minmax(0,1fr) minmax(245px,312px);align-items:start}
.signal-room .stage{max-width:none;margin:0;padding:0;min-width:0}
.signal-hero{position:relative;background:linear-gradient(115deg,#27321e,#151911 80%);border:1px solid #485d2a;border-radius:var(--radius);padding:clamp(15px,3vw,30px);margin-bottom:20px;overflow:hidden}
.signal-hero::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(90deg,transparent 0 29px,#c3ef7914 30px 31px);mask-image:linear-gradient(100deg,transparent 42%,#000)}
.signal-hero>*{position:relative;z-index:1}.signal-hero .eyebrow{color:var(--signal);margin:0 0 7px}
.signal-hero h1{font-size:clamp(2rem,4.1vw,4.3rem);line-height:.98;letter-spacing:-.065em}.signal-hero .lead{max-width:47ch;color:#d4deca;font-size:.95rem;margin-top:10px}
.signal-room .welcome{text-align:left;margin:0 0 11px}.signal-room .voice-access{border:1px solid var(--line);border-radius:var(--radius);padding:9px 13px;margin-top:14px}.signal-room .voice-access summary{min-height:44px;display:flex;align-items:center;font-size:.84rem;color:var(--muted)}
.signal-room .voice-access .side-card{margin:0;max-width:none}
.signal-room .btn{border-color:#4d563d;border-radius:8px;background:#23291c;min-height:44px;color:var(--text)}
.signal-room .btn:hover{background:#303a25}.signal-room .btn.primary{background:var(--signal);color:var(--ink);border-color:transparent}.signal-room .btn.primary:hover{background:#edffa8}
.signal-room .composer{border-color:#48553b;border-radius:var(--radius);background:#1b2017;box-shadow:none;padding:13px}
.signal-room .composer label{color:var(--text)}.signal-room .composer textarea{min-height:83px}
.signal-room .turn{border-radius:9px}.signal-room .turn.is-user{background:#263320}.signal-room .turn b{color:var(--signal)}
.signal-shortcuts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 13px}
.signal-shortcuts .btn{background:transparent;font-size:.83rem;padding-inline:10px}
.signal-room .mode-note{text-align:left;font-size:.77rem;line-height:1.48}
.signal-stack{display:grid;gap:12px;min-width:0}
.signal-panel{border:1px solid var(--line);border-radius:var(--radius);background:#171a13;padding:15px;min-width:0}
.signal-panel .panel-kicker{color:var(--signal);margin-bottom:5px}.signal-panel h2{font-size:1.08rem;line-height:1.22}.signal-panel p:not(.panel-kicker){font-size:.87rem;color:var(--muted);margin:7px 0}
.signal-panel a:not(.btn){color:var(--signal)}.signal-panel .btn{width:100%;margin-top:7px;justify-content:flex-start}
.signal-panel .status-note{color:var(--amber);font-size:.8rem;border-left:2px solid #b78e4b;padding-left:9px}
/* First-screen launchers use the same guarded routes as their modules. */
.signal-launch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 15px}
.signal-launch a{display:flex;flex-direction:column;justify-content:center;min-height:59px;border:1px solid var(--line);border-radius:8px;background:var(--card);padding:8px 10px;color:var(--text);text-decoration:none;font-size:.88rem;font-weight:700;line-height:1.24}
.phone-panel [hidden]{display:none!important}.phone-panel #phone-target{display:block;width:min(100%,23rem);margin-block:8px;padding:10px;font:inherit;color:inherit;background:var(--inset);border:1px solid var(--line);border-radius:8px}
.signal-launch a:hover{border-color:var(--signal);background:#242d1b}.signal-launch small{color:var(--muted);font-size:.71rem;font-weight:500;line-height:1.35;margin-top:3px}
@media(max-width:390px){.signal-launch{gap:5px}.signal-launch a{padding:7px 6px;font-size:.78rem}}
.signal-room :focus-visible{outline:2px solid var(--signal);outline-offset:3px}
@media(max-width:980px){.signal-room{grid-template-columns:158px minmax(0,1fr)}.signal-body{grid-template-columns:minmax(0,1fr) minmax(215px,260px)}}
@media(max-width:780px){.signal-room{grid-template-columns:minmax(0,1fr)}.signal-body{grid-template-columns:minmax(0,1fr);padding:14px}.signal-room .rail{border-right:0;border-bottom:1px solid var(--line);padding:9px 12px}.signal-room .brand{padding:0 2px 5px}.signal-room .rail nav{display:flex;overflow-x:auto;flex-wrap:nowrap;gap:3px;padding-bottom:2px}.signal-room .rail nav>a,.signal-room .rail details{flex:0 0 auto;white-space:nowrap;font-size:.8rem}.signal-room .rail details{max-width:100%}.signal-room .rail details[open]{white-space:normal}.signal-room .top{min-height:48px;padding-inline:14px}.signal-hero{margin-bottom:14px}.signal-room .stage{order:0}}
@media(max-width:390px){.signal-room .actions .btn{padding-inline:7px}.signal-room .composer{padding:10px}.signal-room .composer textarea{min-height:72px}}

`;

export function renderPortal(prefix, mode, lessons, escape) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const label = production ? 'Produkcia' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : link('/modules', 'Moduly') + link('/ops', 'Prevádzka') + link('/settings', 'Nastavenia');
  const prompt = (value, label) => '<button class="btn" type="button" data-compose="' + escape(value) + '">' + escape(label) + '</button>';
  const launcher = (href, title, detail) => link(href, escape(title) + '<small>' + escape(detail) + '</small>');
  return `<div class="workspace signal-room">
  <aside class="rail" aria-label="Pracovný priestor Trinity">
    ${link('/', '<span class="brand-mark" aria-hidden="true">✦</span> Trinity <span class="brand-mini">OS</span>', ' class="brand"')}
    <p class="rail-label">Navigácia</p>
    <nav aria-label="Hlavná navigácia">
      ${link('/', 'Signal Room', ' aria-current="page"')}<a href="#nastroje">Nástroje</a>${ownerLinks}
      ${link('/handbook', 'Príručka Trinity')}
      ${mode === 'access-training' ? link('/mobile/', 'Mobilný pilot') : ''}
      ${local ? '<details><summary>Lekcie</summary><ul>'+lessons.map(({id,title}) => '<li>' + link('/learn/' + id, escape(title)) + '</li>').join('')+'</ul></details>' : ''}
    </nav>
  </aside>
  <div class="surface">
    <header class="top"><strong>TRINITY / SIGNAL ROOM</strong><span class="mode-pill">${label}</span></header>
    <div class="signal-body">
      <section class="stage" aria-labelledby="workspace-title">
        <header class="signal-hero">
          <p class="eyebrow">01 / Pracovné centrum</p>
          <h1 id="workspace-title">Čo dnes spravíme?</h1>
          <p class="lead">${local ? 'Lokálny tréning bez starej pamäte.' : 'Zadaj úlohu, použi nástroj alebo si over stav. Výsledok si môžeš skontrolovať priamo v chate.'}</p>
        </header>
        <nav class="signal-launch" aria-label="Rýchly prístup k nástrojom">
          ${local ? '' : launcher('/learn/hustle?proposal=custom','Hustle','Návrh ponuky')}
          ${launcher('/private-note/','Súkromná poznámka','Šifruje v zariadení')}
          ${launcher('/web-builder','Web Builder','Vytvorí HTML')}
          ${launcher('/phone','Telefón a SIM','Otvorí vytáčanie')}
          ${launcher('/voice','Hlasový rozhovor','Otvorí mikrofón až na klik')}
        </nav>
        <div class="welcome" id="welcome">
          <div class="signal-shortcuts" aria-label="Rýchle zadania">
            ${prompt('/over-nastroje','Overiť nástroje')}${prompt('/cas','Čas servera')}${prompt('/architektura legacy','Pôvodná Trinity')}
          </div>
        </div>
        <div class="conversation">
          <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
          <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
        </div>
        <form class="composer" id="chat">
          <label for="message">Zadanie</label>
          <textarea id="message" rows="3" required maxlength="4000" placeholder="Napríklad: Vytvor web pre moju dielňu…" aria-describedby="chat-privacy"></textarea>
          <div class="actions">
            ${local ? '' : link('/modules','Otvoriť moduly',' class="btn"')}
            <button class="btn" type="button" id="check-pc">Overiť PC</button>
            <button class="btn" type="button" id="clear-chat">Vymazať kontext</button>
            <button class="btn primary" type="submit">Odoslať ↑</button>
          </div>
        </form>
        <p class="hint mode-note" id="chat-privacy">Na odpoveď sa používa kontext posledných troch výmen z tejto karty. Rýchle zadania sa samy neodosielajú.</p>
        <details class="voice-access">
          <summary>Doplnkové ovládanie</summary>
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
      </section>
      <aside class="signal-stack" aria-label="Nástroje a stav">
        <section class="signal-panel" id="nastroje">
          <p class="panel-kicker">02 / Nástroje</p><h2>Spusti kontrolu, nie odhad.</h2>
          <p>Trinity otestuje hodiny, kalkulačku a tvorbu HTML. Zobrazí aj to, čo zostalo neoverené.</p>
          ${prompt('/cas','Čas servera')}${prompt('/vypocitaj ','Otvoriť kalkulačku')}
          ${prompt('/repo cloudflare/workers-sdk','Prečítať verejný GitHub')}
          ${prompt('/precitaj https://developers.cloudflare.com/workers/','Prečítať verejnú stránku')}
          ${prompt('/over-nastroje','Vložiť kontrolu do chatu')}${prompt('/architektura legacy','Čo vedela pôvodná Trinity?')}${prompt('/archiv trinity','Overený historický archív')}${local ? link('/api/capabilities','Technický katalóg',' class="btn"') : link('/modules','Všetky moduly',' class="btn"')}
        </section>
        <section class="signal-panel">
          <p class="panel-kicker">03 / Stav služieb</p><h2>Prevádzkový prehľad</h2>
          <p class="status-note" id="pc-summary" aria-live="polite">Stav zatiaľ neoverený.</p>
          <p>Posledný signál nepotvrdzuje, že sa dajú spúšťať príkazy.</p>
          ${link('/bridge-status','Podrobný stav PC',' class="btn"')}${local ? '' : link('/ops','Prevádzka a tikety',' class="btn"')}
        </section>
        ${local ? '' : '<section class="signal-panel"><p class="panel-kicker">04 / Pracovisko</p><h2>Od zadania k výsledku</h2><p>Hustle pripravuje ponuky bez odoslania. Súkromná poznámka šifruje text v zariadení; nejde o chat.</p>'+link('/web-builder','Vytvoriť web',' class="btn"')+link('/learn/hustle?proposal=custom','Pripraviť ponuku',' class="btn"')+link('/settings','Nastavenia',' class="btn"')+'</section>'}
      </aside>
    </div>
  </div>
</div><script src="${prefix}/assets/chat.js" defer></script>`;
}

