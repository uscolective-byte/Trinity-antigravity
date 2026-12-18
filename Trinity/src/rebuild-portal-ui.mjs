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

/* Signal Room — operator workspace, with the same tokens on the owner pages. */
.signal-room{--bg:#101210;--card:#1a1e18;--inset:#151914;--line:#373f33;--muted:#b7c0b5;--text:#f1f3eb;--signal:#ddff78;--hot:var(--signal);--ink:#13180d;--accent:var(--signal);--amber:#ffd093;--radius:14px;grid-template-columns:212px minmax(0,1fr);background:var(--bg);color:var(--text);min-height:100svh}
.signal-room .rail{background:#121611;border-color:var(--line);padding:24px 14px;min-width:0}
.signal-room .brand{gap:11px;padding:2px 6px 24px;letter-spacing:-.03em}.signal-room .brand-mark{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border:1px solid var(--signal);background:var(--signal);color:var(--ink);border-radius:8px;font-size:1.15rem}
.signal-room .brand-mini{font:700 .62rem ui-monospace,monospace;letter-spacing:.1em;color:var(--muted)}
.signal-room .rail-label,.signal-room .eyebrow,.signal-room .panel-kicker,.signal-room .workspace-code{font:700 .69rem/1.5 ui-monospace,monospace;letter-spacing:.11em;text-transform:uppercase}
.signal-room .rail nav>a,.signal-room .rail summary{display:flex;align-items:center;padding:8px 10px;min-height:44px}
.signal-room .rail nav>a:hover,.signal-room .rail summary:hover,.signal-room .rail nav>a[aria-current]{background:#293323;color:var(--signal)}
.signal-room .surface{background:radial-gradient(ellipse at 86% 0%,#263428 0,transparent 58%),var(--bg)}
.signal-room .top{padding:10px clamp(14px,3vw,34px);border-bottom:1px solid var(--line);min-height:56px;gap:8px}
.signal-room .top strong{color:var(--text);font-size:.84rem;letter-spacing:.03em}
.signal-room .mode-pill{display:inline-flex;align-items:center;gap:7px;border-color:#516043;color:var(--signal);background:#222a18;border-radius:6px;padding:5px 8px;font:700 .7rem/1.4 ui-monospace,monospace}
.signal-room .mode-pill::before{content:'';width:6px;height:6px;flex:none;border-radius:50%;background:currentColor}
.signal-body{max-width:1390px;margin:auto;padding:clamp(16px,3vw,36px);display:grid;gap:clamp(16px,2.4vw,32px);grid-template-columns:minmax(0,1fr) minmax(235px,290px);align-items:start}
.signal-room .stage{max-width:none;margin:0;padding:0;min-width:0}
.signal-hero{position:relative;background:linear-gradient(115deg,#26362a,#151b15 85%);border:1px solid #495a46;border-radius:var(--radius);padding:clamp(14px,2.6vw,27px);margin-bottom:16px;overflow:hidden}
.signal-hero::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(90deg,transparent 0 25px,#b5e5ab13 26px 27px);mask-image:linear-gradient(100deg,transparent 44%,#000)}
.signal-hero>*{position:relative;z-index:1}.signal-hero .eyebrow{color:var(--signal);margin:0 0 5px}
.signal-hero h1{font-size:clamp(1.95rem,4vw,3.8rem);line-height:1;letter-spacing:-.065em}.signal-hero .lead{max-width:55ch;color:#d4deca;font-size:.88rem;margin-top:8px}
.signal-room .voice-access{border:1px solid var(--line);border-radius:var(--radius);padding:5px 13px 10px;margin-top:14px}.signal-room .voice-access summary{min-height:44px;padding-block:10px;font-size:.86rem;color:var(--muted);cursor:pointer}
.signal-room .voice-access .side-card{margin:0;max-width:none}
.signal-room .btn{border-color:#4c5a45;border-radius:9px;background:#232c22;min-height:44px;color:var(--text)}
.signal-room .btn:hover{background:#303e2d}.signal-room .btn.primary{background:var(--signal);color:var(--ink);border-color:transparent}.signal-room .btn.primary:hover{background:#edffa8}
.signal-room .composer{border-color:#56664c;border-radius:var(--radius);background:#1b231a;box-shadow:0 10px 24px #0005;padding:12px}
.signal-room .composer:focus-within{border-color:#a2bc83}
.signal-room .composer label{color:var(--text);font-size:.86rem}.signal-room .composer textarea{min-height:74px}
.signal-room .turn{border-radius:10px}.signal-room .turn.is-user{background:#273429}.signal-room .turn b{color:var(--signal)}
.signal-room .mode-note{text-align:left;font-size:.75rem;line-height:1.45}
.signal-room .tool-shelf{border:1px solid var(--line);border-radius:var(--radius);background:#151b15;padding:6px 12px 12px;margin:14px 0}
.signal-room .tool-shelf summary{min-height:44px;display:list-item;padding-block:9px;cursor:pointer;font-weight:750}
.signal-shortcuts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:5px 0 0}
.signal-shortcuts .btn{justify-content:flex-start;background:#1f281e;text-align:left;font-size:.8rem;padding:8px 10px;overflow-wrap:anywhere}
.signal-room #compose-status:not(:empty){border-left:2px solid var(--amber);padding-left:9px;margin-top:8px}
.signal-stack{display:grid;gap:12px;min-width:0}
.signal-panel{border:1px solid var(--line);border-radius:var(--radius);background:#191f18;padding:15px;min-width:0}
.signal-panel .panel-kicker{color:var(--signal);margin-bottom:5px}.signal-panel h2{font-size:1.04rem;line-height:1.22}.signal-panel p:not(.panel-kicker){font-size:.86rem;color:var(--muted);margin:7px 0}
.signal-panel a:not(.btn){color:var(--signal)}.signal-panel .btn{width:100%;margin-top:7px;justify-content:flex-start}
.signal-panel .status-note{color:var(--amber);font-size:.8rem;border-left:2px solid #ba8f57;padding-left:9px}
.signal-launch-heading{font-size:.95rem;margin-bottom:8px}
.signal-launch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}
.signal-launch a{display:flex;flex-direction:column;justify-content:center;min-height:66px;border:1px solid var(--line);border-radius:10px;background:var(--card);padding:9px 10px;color:var(--text);text-decoration:none;font-size:.86rem;font-weight:700;line-height:1.24;overflow-wrap:anywhere}
.signal-launch a:hover{border-color:var(--signal);background:#273426}.signal-launch small{color:var(--muted);font-size:.72rem;font-weight:500;line-height:1.35;margin-top:3px}
.phone-panel [hidden]{display:none!important}.phone-panel #phone-target{display:block;width:min(100%,23rem);margin-block:8px;padding:10px;font:inherit;color:inherit;background:var(--inset);border:1px solid var(--line);border-radius:8px}
.signal-room :focus-visible{outline:2px solid var(--signal);outline-offset:3px}
.ops{--line:#373f33;--inset:#151914;--hot:#ddff78;--ink:#13180d;--accent:var(--theme-accent)}
.ops section{background:#191f18;border:1px solid var(--line);border-radius:var(--radius)}
@media(max-width:980px){.signal-room{grid-template-columns:164px minmax(0,1fr)}.signal-body{grid-template-columns:minmax(0,1fr) minmax(215px,245px)}}
@media(max-width:780px){.signal-room{grid-template-columns:minmax(0,1fr)}.signal-body{grid-template-columns:minmax(0,1fr);padding:12px}.signal-room .rail{border-right:0;border-bottom:1px solid var(--line);padding:8px 12px}.signal-room .brand{padding:0 2px 5px}.signal-room .rail nav{display:flex;flex-wrap:wrap;gap:3px}.signal-room .rail nav>a,.signal-room .rail details{font-size:.8rem}.signal-room .top{min-height:45px;padding-inline:12px}.signal-hero{margin-bottom:11px}}
@media(max-width:480px){.signal-shortcuts,.signal-launch{grid-template-columns:repeat(2,minmax(0,1fr))}.signal-room .actions .btn{padding-inline:7px}.signal-room .composer{padding:10px}.signal-room .composer textarea{min-height:69px}.signal-room .top strong{font-size:.75rem}}

`;

export function renderPortal(prefix, mode, lessons, escape) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const label = production ? 'Produkcia' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : link('/modules', 'Moduly') + link('/ops', 'Prevádzka') + link('/settings', 'Nastavenia');
  const prompt = (value, label) => '<button class="btn" type="button" data-compose="' + escape(value) + '">' + escape(label) + '</button>';
  const quickActions = [
    ['/over-nastroje', 'Overiť nástroje'],
    ['/cas', 'Čas servera'],
    ['/vypocitaj ', 'Kalkulačka'],
    ['/architektura legacy', 'Pôvodná Trinity'],
    ['/archiv trinity', 'Historický archív'],
    ['/repo cloudflare/workers-sdk', 'Verejný GitHub'],
    ['/precitaj https://developers.cloudflare.com/workers/', 'Verejná stránka'],
  ];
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
          <h1 id="workspace-title">Signal Room</h1>
          <p class="lead">${local ? 'Lokálny tréning bez starej pamäte.' : 'Zadaj úlohu do chatu alebo otvor konkrétny nástroj.'}</p>
        </header>
        <div class="conversation">
          <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
          <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
        </div>
        <form class="composer" id="chat">
          <label for="message">Zadanie</label>
          <textarea id="message" rows="3" required maxlength="4000" placeholder="Napríklad: Vytvor web pre moju dielňu…" aria-describedby="chat-privacy"></textarea>
          <div class="actions">
            <button class="btn" type="button" id="check-pc">Overiť PC</button>
            <button class="btn" type="button" id="clear-chat">Vymazať kontext</button>
            <button class="btn primary" type="submit">Odoslať ↑</button>
          </div>
        </form>
        <p class="hint mode-note" id="chat-privacy">Na odpoveď sa používa kontext posledných troch výmen z tejto karty. Rýchle zadania sa samy neodosielajú.</p>
        <p class="hint" id="compose-status" role="status"></p>
        <details class="tool-shelf" id="nastroje" open>
          <summary>Nástroje do chatu</summary>
          <div class="signal-shortcuts" aria-label="Rýchle zadania">
            ${quickActions.map(([command, title]) => prompt(command, title)).join('')}
          </div>
        </details>
        <h2 class="signal-launch-heading">Pracovné moduly</h2>
        <nav class="signal-launch" aria-label="Rýchly prístup k nástrojom">
          ${local ? '' : launcher('/learn/hustle?proposal=custom','Hustle','Návrh ponuky')}
          ${launcher('/private-note/','Súkromná poznámka','Šifruje v zariadení')}
          ${launcher('/web-builder','Web Builder','Vytvorí HTML')}
          ${launcher('/phone','Telefón a SIM','Otvorí vytáčanie')}
          ${launcher('/voice','Hlasový rozhovor','Otvorí mikrofón až na klik')}
        </nav>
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
        <section class="signal-panel">
          <p class="panel-kicker">02 / Stav služieb</p><h2>Prevádzkový prehľad</h2>
          <p class="status-note" id="pc-summary" aria-live="polite">Stav zatiaľ neoverený.</p>
          <p>Posledný signál nepotvrdzuje, že sa dajú spúšťať príkazy.</p>
          ${link('/bridge-status','Podrobný stav PC',' class="btn"')}${local ? '' : link('/ops','Prevádzka a tikety',' class="btn"')}
        </section>
        ${local ? '' : '<section class="signal-panel"><p class="panel-kicker">03 / Pracovisko</p><h2>Od zadania k výsledku</h2><p>Hustle pripravuje ponuky bez odoslania. Súkromná poznámka šifruje text v zariadení; nejde o chat.</p></section>'}
      </aside>
    </div>
  </div>
</div><script src="${prefix}/assets/chat.js" defer></script>`;
}

