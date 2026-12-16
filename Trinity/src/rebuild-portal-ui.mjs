export const portalCss = `
:root{color-scheme:dark;--bg:#0b0f19;--card:#111827;--inset:#0e1523;--line:#28344b;--muted:#aab8cf;--text:#eef3ff;--accent:#aabaff;--hot:#b9c6ff;--ink:#131b3d;--radius:18px;font:16px/1.5 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;color:var(--text);background:var(--bg);min-height:100vh}
body:has(.workspace),body:has(.ops){background:radial-gradient(ellipse at 82% 0%,#1b2546 0,transparent 37%),var(--bg)}
h1,h2,h3,p{margin:0}a{color:var(--accent);text-underline-offset:.2em}
button,textarea,input{font:inherit;color:inherit}button{cursor:pointer}button:disabled{cursor:wait;opacity:.65}
button,input,textarea,summary,a{-webkit-tap-highlight-color:transparent}
:focus-visible{outline:2px solid #c6d1ff;outline-offset:3px}
.workspace{max-width:1512px;margin:auto;padding:28px;display:grid;grid-template-columns:198px minmax(0,1fr) 265px;gap:22px;align-items:start}
.rail,.stage,.side-card,.ops section{border:1px solid var(--line);border-radius:var(--radius);background:var(--card)}
.rail{padding:18px 14px;position:sticky;top:24px}
.brand{display:flex;align-items:center;gap:10px;font-weight:750;color:var(--text);text-decoration:none;padding:6px 6px 18px;font-size:1.04rem}
.brand-mark{display:grid;place-items:center;width:34px;height:34px;border:1px solid #697bc6;background:#252f56;border-radius:11px;color:#dce4ff}
.rail-label,.eyebrow{font-size:.72rem;text-transform:uppercase;letter-spacing:.13em;color:var(--muted);font-weight:750}
.rail-label{margin:12px 8px 7px}.rail nav{display:grid;gap:3px}
.rail nav>a,.rail summary{padding:8px 9px;border-radius:8px;text-decoration:none;color:var(--text);min-height:42px}
.rail nav>a:hover,.rail summary:hover,.rail nav>a[aria-current]{background:#222e50;color:#e4ebff}
.rail details ul{margin:.4rem 0;padding-left:1.4rem}
.stage{min-width:0;overflow:hidden}
.stage-head{padding:23px 26px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.stage-head h1,.ops h1{font-size:clamp(1.7rem,2.4vw,2.3rem);line-height:1.15;letter-spacing:-.04em;margin-top:3px}
.mode-pill{border-radius:999px;border:1px solid #52618a;padding:5px 10px;color:#d7e0ff;font-size:.73rem;font-weight:700;white-space:nowrap}
.conversation{padding:clamp(16px,3vw,30px);display:grid;gap:16px;min-height:clamp(136px,26vh,280px);align-content:start}
.welcome p,.hint,.side-card p,.ops section>p{color:var(--muted)}
.welcome h2{font-size:clamp(1.2rem,2vw,1.56rem);margin-bottom:5px}
.turns{display:grid;gap:12px}
.turn{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--inset);overflow-wrap:anywhere;white-space:pre-wrap;min-width:0}
.turn.is-user{margin-left:clamp(0px,5vw,44px);background:#202a47}
.turn b{display:block;color:#d4deff;font-size:.76rem;letter-spacing:.02em;margin-bottom:3px}
#result:empty,#turns:empty{display:none}
.composer{border-top:1px solid var(--line);padding:17px clamp(16px,3vw,26px) 20px;display:grid;gap:9px}
.composer label{font-size:.85rem;font-weight:700}
.composer textarea,.ops input[type=text]{min-width:0;width:100%;border:1px solid #465572;background:var(--inset);border-radius:12px;padding:11px 12px}
.composer textarea{resize:vertical;min-height:88px;max-height:360px;scroll-margin-block:12vh}
.composer textarea::placeholder{color:#95a4be}
.actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.hint{font-size:.8rem}
.btn,.ops button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 12px;border:1px solid #526184;border-radius:10px;background:#1a253c;color:var(--text);font-weight:650;text-align:center;text-decoration:none}
.btn:hover,.ops button:hover{background:#28385b}
.btn.primary,.ops button[value=approved],.ops button[type=submit]{background:var(--hot);color:var(--ink);border-color:transparent}
.support{display:grid;gap:14px}
.side-card{padding:16px;display:grid;gap:9px}
.side-card h2{font-size:1rem}
.side-card p,.side-card a{font-size:.87rem}
.side-card [data-state=recent-signal]{color:#a5ead0}
.side-card [data-state=stale-signal]{color:#f3d09a}
.side-card kbd{font:inherit;color:#dbe4ff;background:#263451;border-radius:5px;padding:0 4px}
.ops{max-width:1050px;margin:0 auto;padding:24px clamp(14px,4vw,36px) 45px}
.ops nav{margin-bottom:18px}.ops section{margin-top:16px;padding:clamp(14px,3vw,22px)}
.ops h2{font-size:1.18rem;margin-bottom:9px}.ops ol,.ops ul{padding-inline-start:1.35rem}
.ops li{margin-block:8px;overflow-wrap:anywhere}
.ops form{display:flex;flex-wrap:wrap;align-items:end;gap:9px;margin-block:12px}
.ops label{min-width:0;max-width:100%;flex:1 1 14rem}.ops code{overflow-wrap:anywhere;color:#d4deff}
.ops summary{cursor:pointer}
@media(max-width:1060px){.workspace{grid-template-columns:172px minmax(0,1fr);gap:14px;padding:18px}.support{grid-column:2;grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:690px){.workspace{grid-template-columns:minmax(0,1fr);padding:10px;gap:10px}.rail{position:static;padding:8px 10px}.brand{padding:4px 4px 8px}.rail-label{display:none}.rail nav{display:flex;flex-wrap:wrap;gap:2px}.rail nav>a,.rail summary{font-size:.8rem;padding:8px}.stage-head{padding:15px}.support{grid-column:1;grid-template-columns:minmax(0,1fr)}.composer{padding:13px 15px}.mode-pill{font-size:.67rem}}
@media(prefers-reduced-motion:no-preference){.btn,.rail a{transition:background-color .15s ease}}
`;

export function renderPortal(prefix, mode, lessons, escape) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const label = production ? 'Produkcia' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : link('/ops', 'Prevádzka a lístky') +
    link('/learn/hustle?proposal=custom', 'Pripraviť návrh ponuky');
  return `<div class="workspace">
  <aside class="rail" aria-label="Pracovný priestor">
    ${link('/', '<span class="brand-mark" aria-hidden="true">T</span> Trinity', ' class="brand"')}
    <p class="rail-label">Pracovný priestor</p>
    <nav aria-label="Hlavná navigácia">
      ${link('/', 'Rozhovor', ' aria-current="page"')}${ownerLinks}
      ${link('/bridge-status', 'Podrobný stav PC')}${link('/handbook', 'Príručka Trinity')}
      ${mode === 'access-training' ? link('/mobile/', 'Mobilný pilot') : ''}
      <details><summary>Lekcie a katalóg</summary><ul>${lessons.map(({id,title}) => '<li>' + link('/learn/' + id, escape(title)) + '</li>').join('')}</ul>${link('/api/capabilities', 'Katalóg nástrojov')}</details>
    </nav>
  </aside>
  <section class="stage" aria-labelledby="workspace-title">
    <header class="stage-head">
      <div><p class="eyebrow">Pracovný priestor</p><h1 id="workspace-title">Trinity</h1></div>
      <span class="mode-pill">${label}</span>
    </header>
    <div class="conversation">
      <div class="welcome" id="welcome"><h2>Čo dnes riešime?</h2>
      <p>${local ? 'Lokálny tréning bez starej pamäte.' : 'Pýtaj sa po slovensky, priprav text alebo over stav PC.'}</p></div>
      <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
      <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
    </div>
    <form class="composer" id="chat">
      <label for="message">Správa</label>
      <textarea id="message" rows="3" required maxlength="4000" placeholder="Napíš, čo potrebuješ…" aria-describedby="chat-privacy"></textarea>
      <div class="actions">
        <button class="btn primary" type="submit">Odoslať</button>
        <button class="btn" type="button" id="check-pc">Overiť PC</button>
        <button class="btn" type="button" id="clear-chat">Vymazať kontext</button>
      </div>
      <p class="hint" id="chat-privacy">Na ďalšiu odpoveď sa používa kontext posledných troch výmen z tejto karty.</p>
    </form>
  </section>
  <aside class="support" aria-label="Stav a pomoc">
    <section class="side-card"><h2>PC Bridge</h2>
      <p id="pc-summary" aria-live="polite">Stav zatiaľ neoverený.</p>
      ${link('/bridge-status', 'Detail signálu')}
    </section>
    <section class="side-card"><h2>Čo vie Trinity?</h2>
      <p>Napíš <kbd>/nastroje</kbd> pre prehľad možností alebo <kbd>/architektura</kbd> pre príručku.</p>
      <p>Schválený lístok nie je vykonaná akcia.</p>
    </section>
  </aside>
</div><script src="${prefix}/assets/chat.js" defer></script>`;
}
