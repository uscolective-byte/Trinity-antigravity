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

/* Photocopied street poster above a single working surface. No external visual assets. */
.switchboard{color-scheme:dark;--inset:#1b1b19;--line:#55534a;--text:#f4efe5;--muted:#c7c1b4;--action:#e6fc39;min-height:100svh;background:#141412;color:var(--text);padding:0 clamp(12px,4vw,48px) 30px}
.switch-header,.switch-main{max-width:1080px;margin:auto}
.switch-header{min-height:54px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0}
.switch-id{display:flex;align-items:center;gap:7px;min-height:44px;color:var(--text);text-decoration:none;font:900 .89rem ui-monospace,monospace;text-transform:uppercase;white-space:nowrap}
.switch-mark{display:grid;place-items:center;width:25px;height:25px;background:var(--action);color:#161713;transform:rotate(-6deg)}
.switch-mode{padding:3px 6px;border:1px solid #827d6f;color:var(--muted);font:700 .69rem ui-monospace,monospace;text-transform:uppercase}
.switch-nav{display:flex;flex-wrap:wrap;gap:2px 12px}
.switch-nav a{min-height:44px;display:flex;align-items:center;color:var(--muted);font-size:.84rem;text-decoration:none}
.switch-nav a:hover,.switch-nav a:focus-visible{color:var(--action);text-decoration:underline}
.switch-intro{isolation:isolate;position:relative;overflow:hidden;background:#e8dfcb;color:#151511;padding:clamp(14px,3vw,27px);margin-bottom:14px;border-bottom:5px solid var(--action)}
.switch-intro::before{content:"";position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(169deg,transparent 0 25px,#2720140d 26px 28px),repeating-linear-gradient(3deg,transparent 0 3px,#34291518 4px 5px)}
.switch-intro::after{content:"";position:absolute;z-index:-1;right:0;inset-block:0;width:25%;background:repeating-linear-gradient(135deg,#25241b 0 6px,transparent 6px 12px);opacity:.2;mask-image:linear-gradient(to right,transparent,#000)}
.switch-title{font:800 .73rem ui-monospace,monospace;letter-spacing:.11em;text-transform:uppercase}
.switch-wordmark{font:1000 clamp(2.6rem,9vw,7.3rem)/.87 system-ui,sans-serif;letter-spacing:-.088em;text-transform:uppercase;transform:rotate(-2deg);transform-origin:left center;margin:8px 0 12px}
.switch-intro p{font-size:.81rem;font-weight:720}
.switch-pair{display:grid;gap:0;min-width:0;border:1px solid var(--line);border-left:4px solid var(--action)}
.switch-card{min-width:0;background:#191917}
.switch-card-head{display:flex;align-items:center;gap:9px;min-height:42px;padding:7px 12px;border-bottom:1px solid var(--line)}
.switch-num{font:800 .72rem ui-monospace,monospace;color:#151511;background:var(--action);padding:4px 6px;transform:rotate(-4deg)}
.switch-card-head h2{color:var(--text);font:850 .81rem ui-monospace,monospace;text-transform:uppercase;letter-spacing:.04em}
.switchboard .composer{margin:0;padding:10px 12px;border:0;border-radius:0;background:transparent;box-shadow:none}
.switchboard .composer label{color:var(--muted)}
.switchboard .composer textarea{border:1px solid #787365;border-radius:0;background:#10100f;padding:9px;min-height:78px;font-size:16px}
.switchboard .composer textarea::placeholder{color:#b8b2a6}
.switchboard .composer .actions{gap:5px}
.switchboard .btn{border:1px solid #787365;border-radius:0;background:#242420;color:var(--text);min-height:44px;font-size:.81rem;padding:6px 9px}
.switchboard .btn:hover{border-color:var(--action);background:#313122}
.switchboard .btn.primary{border-color:var(--action);background:var(--action);color:#171711;font-weight:880;margin-left:auto}
.switchboard .btn.primary:hover{background:#f0ff88}
.switchboard .hint{color:var(--muted);font-size:.74rem}
.switch-sample{border-top:1px dashed #55534a;padding-top:3px}
.switch-sample summary{display:list-item;cursor:pointer;min-height:44px;padding-block:10px;color:var(--action);font-size:.8rem;font-weight:750}
.switch-sample-items{display:flex;flex-wrap:wrap;gap:6px;padding:0 0 6px}
.switch-sample .btn{text-align:left}

#compose-status:empty{display:none}.switchboard #compose-status:not(:empty){border-left:2px solid var(--action);padding-left:7px}
.switch-output{border-top:1px dashed #7b7767;background:#1d1d19}
.switch-output .conversation{padding:9px 12px;margin:0;gap:6px}
.switch-output .turns{gap:7px}.switch-output .turn,.switch-output .turn.is-user{border-radius:0;border-color:var(--line);background:#23231e;margin-left:0}
.switch-output .turn.is-user{border-left:3px solid #b1aa93;background:#2c2b24}
.switch-output .turn b,.switch-output a{color:var(--action)}
.switch-output .switch-empty{display:none;color:var(--muted);font-size:.82rem}
.switch-output:has(#result:empty):has(#turns:empty) .switch-empty{display:block}
.switch-rack{margin-top:16px;border:1px solid var(--line)}
.switch-rack .switch-card-head{background:var(--action);border-bottom-color:#141412}
.switch-rack .switch-card-head h2{color:#141412}
.switch-rack .switch-num{color:var(--action);background:#141412}
.switch-rack-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0}
.switch-lane{border-right:1px dashed #635f53;min-width:0;padding:10px;display:grid;gap:5px;align-content:start}
.switch-lane:last-child{border-right:0}
.switch-lane h3{margin:0 0 3px;color:var(--muted);font:800 .75rem ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
.switch-lane .btn{justify-content:flex-start;text-align:left;overflow-wrap:anywhere}
.switch-lane .switch-module{align-items:flex-start;display:flex;flex-direction:column;justify-content:center;line-height:1.2}
.switch-lane .switch-module small{display:block;color:var(--muted);font-size:.7rem;font-weight:480;margin-top:3px}
.switch-fold{margin-top:12px;border-top:1px dashed #827d6f;padding:4px 0 9px;background:transparent}
.switch-fold summary{min-height:44px;padding-block:10px;cursor:pointer;font-size:.83rem;color:var(--muted)}
.switch-fold p{color:var(--muted);margin:4px 0;font-size:.82rem}
.switch-fold .status-note{color:var(--action)}
.switch-misc{margin:8px 0;display:flex;flex-wrap:wrap;gap:6px}
.switchboard :focus-visible{outline:2px solid var(--action);outline-offset:3px}
.phone-panel [hidden]{display:none!important}.phone-panel #phone-target{display:block;width:min(100%,23rem);margin-block:8px;padding:10px;font:inherit;color:inherit;background:var(--inset);border:1px solid var(--line);border-radius:8px}
@media(min-width:880px){.switch-main{display:grid;grid-template-columns:minmax(0,1fr) minmax(255px,.42fr);gap:14px;align-items:start}.switch-intro,.switch-fold{grid-column:1/-1;margin:0}.switch-rack{margin-top:0}.switch-rack-grid{grid-template-columns:1fr}.switch-lane{border-right:0;border-bottom:1px dashed #635f53;grid-template-columns:repeat(2,minmax(0,1fr))}.switch-lane h3{grid-column:1/-1}.switch-lane:last-child{border-bottom:0}}
@media(max-width:600px){.switch-header{flex-wrap:wrap;gap:0 10px}.switch-nav{width:100%;border-top:1px dashed #55534a}.switch-nav a{font-size:.73rem}.switch-rack-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.switch-lane:nth-child(2){border-right:0}.switch-lane:last-child{grid-column:1/-1;border-top:1px dashed #635f53;grid-template-columns:repeat(2,minmax(0,1fr))}.switch-lane:last-child h3{grid-column:1/-1}.switchboard .composer .actions .btn{padding-inline:7px}.switch-intro p{max-width:31ch}}

.switchboard [hidden]{display:none!important}
.switch-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding-block:4px;margin-bottom:10px;border-block:1px dashed #716e5f}
.switch-tabs button{font:850 .77rem ui-monospace,monospace;text-transform:uppercase;min-width:0}
.switch-tabs button[aria-selected=true]{background:var(--action);color:#171711;border-color:var(--action)}
.switch-start,.switch-profile{background:#1b1b18;border:1px solid var(--line);border-left:4px solid var(--action);padding:clamp(12px,3vw,24px)}
.switch-start h2,.switch-profile h2{font-size:clamp(1.2rem,4vw,2rem);line-height:1.22}
.switch-start p,.switch-profile p{color:var(--muted);max-width:60ch;margin:.4rem 0;font-size:.86rem}
.switch-start-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:12px}
.switch-start-actions button{justify-content:space-between;text-align:left;overflow-wrap:anywhere}
.switch-start-actions b{margin-left:5px;color:var(--action)}
.switch-profile form{display:grid;gap:7px;max-width:390px;margin-top:13px;font-size:.9rem}
.switch-profile input,.switch-profile select{color:var(--text);background:var(--inset);border:1px solid #827d6f;border-radius:0;padding:8px;min-height:44px;font:inherit;width:100%}
.switch-profile .actions{margin-top:5px}
.switch-profile .actions .primary{margin-left:0}
.switch-profile #profile-status:empty,.switch-start #profile-focus-label:empty{display:none}
.switch-main:has(.switch-tabs:not([hidden])) > *{grid-column:1/-1}
.switch-main:has(.switch-tabs:not([hidden])) .switch-rack-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.switch-main:has(.switch-tabs:not([hidden])) .switch-lane{border-right:1px dashed #635f53;border-bottom:0}
.switch-main:has(.switch-tabs:not([hidden])) .switch-lane:last-child{border-right:0}
@media(max-width:600px){
  .switch-tabs .btn{padding-inline:3px}
  .switch-start-actions{grid-template-columns:minmax(0,1fr)}
  .switch-main:has(.switch-tabs:not([hidden])) .switch-rack-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .switch-main:has(.switch-tabs:not([hidden])) .switch-lane:nth-child(2){border-right:0}
}

/* The mural is decorative. All navigation and copy stay on readable surfaces. */
.switchboard{--inset:#12131c;--line:#4e465a;--text:#fff8f5;--muted:#cbc3d3;--action:#74f6dc;background:#101018}
.switch-mark{background:var(--action);color:#08231e;border-radius:4px;transform:rotate(-9deg)}
.switch-mode{border:1px solid #6c5a79;border-radius:999px;padding:4px 8px}
.switch-intro{background:#211929;color:var(--text);border:1px solid #594567;border-bottom:3px solid #ff805e;border-radius:14px 14px 4px 4px;padding:clamp(12px,3vw,24px)}
.switch-intro::before{background:repeating-linear-gradient(0deg,#140f1b 0 2px,transparent 2px 30px),radial-gradient(ellipse at 42% 36%,#674886 0%,transparent 67%),linear-gradient(110deg,#161420,#2d1834)}
.switch-intro::after{width:100%;background:repeating-linear-gradient(90deg,transparent 0 91px,#140f1b 91px 93px);mask-image:none;opacity:.34}
.switch-title{color:#edddd9;letter-spacing:.085em;font-size:clamp(.65rem,2.1vw,.78rem)}
.switch-wordmark{position:absolute;width:1px;height:1px;margin:-1px;padding:0;clip-path:inset(50%);white-space:nowrap;overflow:hidden}
.mural-tag{display:block;width:min(100%,510px);height:auto;margin:1px 0 0}
.switch-intro p{color:#ffebe3;font-weight:650;font-size:.81rem;margin-bottom:2px}
.switch-card,.switch-start,.switch-profile{background:#1b1924;border-color:#554861;border-radius:12px}
.switch-start,.switch-profile,.switch-pair{border-left:3px solid var(--action);border-radius:11px;overflow:hidden}
.switch-card-head{background:#242030;border-bottom:1px solid #4f445c}
.switch-num{background:#c9a9ff;color:#201332;transform:rotate(-5deg);border-radius:3px}
.switchboard .composer textarea{background:#14131e;border:1px solid #71637c;border-radius:8px}
.switchboard .btn{border-color:#686079;background:#292536;border-radius:7px}
.switchboard .btn:hover{border-color:var(--action);background:#343046}
.switchboard .btn.primary,.switch-tabs button[aria-selected=true]{background:var(--action);color:#0a2521;border-color:var(--action)}
.switchboard .btn.primary:hover,.switchboard .switch-tabs button[aria-selected=true]:hover{background:#a4fce9;color:#0a2521}
.switch-tabs{border:0;padding:0;gap:6px;margin:12px 0 10px}
.switchboard .switch-tabs .btn{border-bottom-width:3px}
.switchboard .switch-tabs .btn[aria-selected=true]{border-bottom-color:#b578ff}
.switch-output{border-top:1px dashed #6b5b79;background:#1a1725}
.switch-output .turn,.switch-output .turn.is-user{background:#242033;border-color:#5b4c6a;border-radius:6px}
.switch-output .turn.is-user{background:#2b2239;border-left-color:#c9a9ff}
.switch-rack .switch-card-head{background:#bf9cf3;border-radius:10px 10px 0 0;border-bottom:0}
.switch-rack .switch-card-head h2{color:#1c102d}
.switch-rack .switch-num{background:#271638;color:#efe2ff}
.switch-lane,.switch-main:has(.switch-tabs:not([hidden])) .switch-lane{border-color:#625171}
.switch-fold{border-color:#655373}
.switch-profile input,.switch-profile select{border-radius:7px;border-color:#726383;background:#161320}
.switch-sample{border-color:#665571}
@media(min-width:880px){.switch-intro p{position:absolute;right:24px;bottom:22px;max-width:31ch}}
@media(max-width:600px){.switch-intro p{max-width:none}.switch-tabs .btn{font-size:.72rem;padding-inline:3px}}
@media(prefers-reduced-motion:reduce){.switchboard *{transition:none!important}}

`;

export function renderPortal(prefix, mode, lessons, escape) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const label = production ? 'Produkcia' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : link('/modules', 'Moduly') + link('/ops', 'Prevádzka') + link('/settings', 'Nastavenia');
  const prompt = (value, label) => '<button class="btn" type="button" data-compose="' + escape(value) + '">' + escape(label) + '</button>';
  const moduleLink = (href, title, detail) => link(href, escape(title) + '<small>' + escape(detail) + '</small>', ' class="switch-module btn"');
  const tabs = ['start','chat','tools','profile'];
  const labels = ['Štart','Chat','Nástroje','Profil'];
  return `<div class="switchboard">
    <header class="switch-header">
      ${link('/', '<span class="switch-mark" aria-hidden="true">T</span> Trinity', ' class="switch-id" aria-current="page"')}
      <span class="switch-mode">${label}</span>
      <nav class="switch-nav" aria-label="Hlavná navigácia">
        ${ownerLinks}${link('/handbook', 'Príručka Trinity')}
        ${mode === 'access-training' ? link('/mobile/', 'Mobilný pilot') : ''}
      </nav>
    </header>
    <div class="switch-main">
      <header class="switch-intro">
        <div class="switch-title">Underground Street Collective / 01</div>
        <h1 class="switch-wordmark" id="workspace-title">Trinity</h1>
        <svg class="mural-tag" viewBox="0 0 640 224" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="mural-paint" x2="0" y2="100%"><stop stop-color="#fff5ed"/><stop offset=".48" stop-color="#ffb38f"/><stop offset="1" stop-color="#ff664c"/></linearGradient>
    <g id="mural-letters">
      <path d="M25 67 114 50 107 86 83 92 64 169 34 174 49 100 23 105Z"/>
      <path fill-rule="evenodd" d="M121 61 174 50 199 73 188 108 169 123 187 154 156 168 139 133 127 170 99 174ZM139 87 133 111 164 101 169 84 164 81Z"/>
      <path d="m205 61 66-16-9 31-15 4-15 58 16-2-9 31-66 16 9-31 16-4 16-58-18 4Z"/>
      <path d="m275 61 28-14 17 58 16-63 30-7-28 122-28 10-17-55-15 63-31 10Z"/>
      <path d="m373 56 63-14-8 30-17 5-15 57 16-4-7 32-66 17 7-30 17-5 16-59-16 4Z"/>
      <path d="m437 49 85-18-8 34-24 6-20 87-33 9 21-88-29 5Z"/>
      <path d="m518 46 29-8 9 39 29-48 38-9-56 91-14 47-33 11 15-54Z"/>
    </g>
  </defs>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 157C97 108 433 30 589 41c67 5 10 54-58 84-102 44-374 90-486 78" stroke="#573793" stroke-width="26" opacity=".8"/>
    <path d="M10 165C110 126 415 72 583 54m-97 107c-115 30-249 53-352 51m-38-168c22-5 57-10 94-7" stroke="#63f5db" stroke-width="5"/>
    <path d="m57 190 6 22m24-26 4 14m373-28 2 17m60-17 3 26" stroke="#ff735b" stroke-width="7"/>
    <path d="m366 35 6-24 14 12 16-16 9 11 21-11-6 16" stroke="#ffbf90" stroke-width="5"/>
  </g>
  <use href="#mural-letters" transform="translate(6 10)" fill="#43286d" stroke="#382558" stroke-width="19" stroke-linejoin="round"/>
  <use href="#mural-letters" fill="url(#mural-paint)" stroke="#0c0811" stroke-width="10" stroke-linejoin="round" paint-order="stroke fill"/>
  <path d="m29 79 65-14m35 8 40-9m46 4 36-9m191-1 67-15m66 5 24-10" fill="none" stroke="#fff9ee" stroke-opacity=".92" stroke-linecap="round" stroke-width="4"/>
  <g fill="#9c71ff"><circle cx="14" cy="106" r="4"/><circle cx="38" cy="46" r="3"/><circle cx="612" cy="105" r="6"/><circle cx="626" cy="92" r="3"/><circle cx="446" cy="192" r="4"/><circle cx="303" cy="207" r="3"/></g>
</svg>
        <p>${local ? 'Lokálny tréning bez starej pamäte.' : 'Zadaj úlohu, použi nástroj alebo začni rozhovor.'}</p>
      </header>
      ${local && lessons.length ? '<details class="switch-fold"><summary>Lekcie</summary><ul>'+lessons.map(({id,title}) => '<li>' + link('/learn/' + id, escape(title)) + '</li>').join('')+'</ul></details>' : ''}
      <div class="switch-tabs" role="tablist" aria-label="Pracovisko Trinity" hidden>
        ${tabs.map((tab, i) => '<button class="btn" type="button" id="workspace-tab-' + tab + '" role="tab" data-workspace-tab="' + tab + '" aria-controls="workspace-' + tab + '" aria-selected="false" tabindex="-1">' + labels[i] + '</button>').join('')}
      </div>
      <section class="switch-start" id="workspace-start" role="tabpanel" data-workspace-panel aria-labelledby="workspace-tab-start" hidden>
        <h2 id="profile-greeting">Vyber, na čom chceš pracovať.</h2>
        <p id="profile-focus-label"></p>
        <p>Začni rozhovor, otvor si nástroje alebo si nastav pracovný profil.</p>
        <div class="switch-start-actions">
          <button type="button" class="btn" data-workspace-open="chat" disabled>Otvoriť chat <b aria-hidden="true">→</b></button>
          <button type="button" class="btn" data-workspace-open="tools" disabled>Otvoriť nástroje <b aria-hidden="true">→</b></button>
          <button type="button" class="btn" data-workspace-open="profile" disabled>Nastaviť profil <b aria-hidden="true">→</b></button>
        </div>
      </section>
      <div class="switch-pair" id="workspace-chat" role="tabpanel" aria-labelledby="workspace-tab-chat" data-workspace-panel>
        <section class="switch-card" aria-labelledby="input-title">
          <div class="switch-card-head"><span class="switch-num" aria-hidden="true">01</span><h2 id="input-title">Napíš Trinity</h2></div>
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
            <details class="switch-sample">
              <summary>Vyskúšaj príklad</summary>
              <p class="hint">Ťuknutím vložíš zadanie. Odoslanie je na tebe.</p>
              <div class="switch-sample-items">
                ${prompt('Koľko je 6 krát 7?', 'Výpočet bez lomky')}
                ${prompt('Vytvor web pre Cyklodielňu | Servis bicyklov na objednávku', 'Návrh webu')}
              </div>
            </details>
          </form>
        </section>
        <section class="switch-card switch-output" aria-labelledby="output-title">
          <div class="switch-card-head"><span class="switch-num" aria-hidden="true">02</span><h2 id="output-title">Rozhovor a výsledky</h2></div>
          <div class="conversation">
            <p class="switch-empty">Po odoslaní sa tu zobrazí odpoveď alebo výsledok nástroja.</p>
            <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
            <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
          </div>
        </section>
      </div>
      <section id="workspace-tools" role="tabpanel" aria-labelledby="workspace-tab-tools" data-workspace-panel>
      <section class="switch-card switch-rack" id="nastroje" aria-labelledby="rack-title">
        <div class="switch-card-head"><span class="switch-num" aria-hidden="true">03</span><h2 id="rack-title">Panel nástrojov</h2></div>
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
      </section>
      <section class="switch-profile" id="workspace-profile" role="tabpanel" aria-labelledby="workspace-tab-profile" data-workspace-panel hidden>
        <h2>Pracovný profil</h2>
        <p id="profile-local-note">Profily aj zameranie ostávajú v tomto prehliadači. Nejde o účty, oprávnenia ani oddelené histórie chatu. Na zdieľanom zariadení používaj iba prezývku.</p>
        <form id="local-profile" data-profile-scope="${mode}" aria-describedby="profile-local-note">
          <label for="profile-picker">Vyber pracovný profil</label>
          <select id="profile-picker"></select>
          <label for="profile-name">Prezývka</label>
          <input id="profile-name" type="text" required maxlength="48" autocomplete="off">
          <label for="profile-focus">Zameranie</label>
          <select id="profile-focus">
            <option value="all">Bez zamerania</option><option value="building">Tvorba</option>
            <option value="research">Výskum</option><option value="business">Biznis</option>
          </select>
          <div class="actions">
            <button type="submit" class="btn primary" id="profile-save">Vytvoriť profil</button>
            <button type="button" class="btn" id="profile-add" hidden>Nový profil</button>
            <button type="button" class="btn" id="profile-remove" hidden>Odstrániť profil</button>
          </div>
          <p id="profile-status" role="status"></p>
        </form>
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
