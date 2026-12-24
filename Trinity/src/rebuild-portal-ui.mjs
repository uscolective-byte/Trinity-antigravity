import { face } from './matrix-face.mjs';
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

.matrix{--action:#65ff9a;--line:#223e32;--muted:#aac1b6;--text:#f2fff8;--inset:#08150f;--accent:var(--action);background:radial-gradient(ellipse at 75% 0,#0a2319,transparent 58%),#030706;padding:0 16px 110px;font:15px/1.45 system-ui,sans-serif}
.matrix .switch-header,.matrix .switch-main{max-width:900px;display:block}
.matrix .switch-header{display:flex;min-height:74px;border-bottom:1px solid var(--line);margin-bottom:20px}
.matrix .switch-id{font:600 16px system-ui;letter-spacing:4px;gap:12px}
.matrix .switch-id svg{width:37px;height:37px;color:var(--action);filter:drop-shadow(0 0 7px #49ff9577)}
.matrix .switch-mode{color:var(--action);border-color:#29533c;font:11px system-ui;text-transform:none;padding:4px 11px}
.matrix .switch-nav{border:0;gap:12px}
.matrix .switch-intro,.matrix .switch-pair .switch-num{display:none}
.matrix .switch-pair .switch-card-head{background:none;border:0}
.matrix .switch-pair h2{font:600 16px system-ui;letter-spacing:0;text-transform:none}
.matrix .switch-pair .switch-card:first-child .switch-card-head,.matrix .composer label[for=message]{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.matrix .switch-output .switch-empty{border:1px solid #215338;padding:12px 16px;color:#dcffeb;border-radius:4px 16px 16px 16px;background:#0b2116;width:fit-content;font-size:15px}
.matrix .switch-output .turn{border-radius:4px 16px 16px;background:#0b2116}
.matrix .switch-output .turn.is-user{border-radius:16px 4px 16px 16px;background:#1f2825;margin-left:auto}
.matrix .switch-output .turn b{color:#7dfda8}
.matrix .composer{padding:14px}
.matrix .composer textarea{min-height:54px;height:64px;background:#030a07}
.mx-shortcuts{display:flex;flex-wrap:wrap;gap:6px;padding:12px}
.matrix .mx-shortcuts .btn{font:500 13px system-ui;color:var(--action);border-radius:20px;min-height:38px;padding:6px 12px}
.matrix .switch-output .switch-card-head{padding:18px 14px}
.matrix .switch-output .switch-card-head h2{display:flex;align-items:center;gap:10px}
.matrix .switch-output .switch-card-head svg{color:var(--action)}
.matrix .switch-pair .composer .actions{gap:4px}
.matrix .switch-start #profile-greeting:empty{display:none}
.matrix .switch-start{background:none;border:none;padding:0}
.matrix .switch-start #profile-greeting{font:500 16px system-ui;margin-bottom:12px;color:var(--muted)}
.matrix .btn,.matrix .switch-card,.matrix .switch-profile,.matrix .switch-card-head,.matrix .composer textarea,.matrix .turn,.matrix .switch-profile :is(select,input){background:#0b1712;border:1px solid var(--line);border-radius:14px;color:var(--text)}
.matrix .btn:hover,.matrix .tile:hover,.matrix .mx-chat:hover{background:#123022;border-color:var(--action);color:var(--text)}
.matrix .switch-tabs{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:min(100%,932px);grid-template-columns:repeat(5,1fr);background:#040b08fa;border:1px solid var(--line);margin:0;padding:6px 6px calc(7px + env(safe-area-inset-bottom));z-index:5;border-radius:20px 20px 0 0}
.matrix .switch-tabs.evolve-enabled{grid-template-columns:repeat(6,minmax(0,1fr))}
.matrix .switch-tabs .btn{display:grid;place-items:center;gap:4px;font:500 12px system-ui;border:none;text-transform:none;background:none;color:var(--muted);padding:6px 0}
.matrix .switch-tabs .btn[aria-selected=true]{background:linear-gradient(transparent,#0b2f1b);color:var(--action);text-shadow:0 0 12px #61ff97}
.matrix .switch-tabs [aria-selected=true] svg{filter:drop-shadow(0 0 5px #5eff98aa)}
.mx-hero,.mx-chat,.tile,.mx-bio{position:relative;overflow:hidden;border:1px solid #284736;border-radius:19px;background:linear-gradient(120deg,#0f2119,#080f0c)}
.mx-hero{display:flex;align-items:center;min-height:clamp(204px,32vw,304px);background:radial-gradient(ellipse at 28% 120%,#10432c,transparent 48%),#050f0a;padding:clamp(16px,4vw,36px);isolation:isolate}
.mx-hero:before,.matrix .switch-output:before{content:"01  10 1010  011  00  1001  100 01  101  010  01 110  1101  101 10  010  10  10  001  10 0110  10  01 101 010 110  1100";position:absolute;inset:0;writing-mode:vertical-rl;font:13px/25px monospace;letter-spacing:6px;word-spacing:12px;color:#44ff852e;pointer-events:none;mask-image:linear-gradient(#000,transparent)}
.mx-hero img{position:absolute;right:0;top:0;width:58%;height:100%;object-fit:cover;object-position:55% 40%;mask-image:linear-gradient(90deg,transparent,#000 43%);z-index:-1}
.mx-hero small{font:600 10px monospace;letter-spacing:2px;color:var(--action)}
.matrix .mx-hero h2{font:400 clamp(23px,5.8vw,48px)/1.16 Georgia,serif;letter-spacing:-.04em;margin:10px 0 4px}
.matrix .mx-hero p{font-size:13px;margin:0 0 22px}
.matrix .mx-hero .btn.primary{padding:9px 16px;border-radius:10px;margin:0;color:#04210f;background:var(--action)}
.mx-chat{display:flex;align-items:center;gap:14px;width:100%;padding:16px 20px;margin:14px 0;text-align:left}
.mx-chat span{margin-left:auto;color:var(--action);font-size:22px}
.mx-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.tile{display:grid;gap:4px;padding:18px;text-align:left}
.tile svg,.mx-chat svg,.matrix .switch-num{color:var(--action);filter:drop-shadow(0 0 7px #65ff9955)}
.tile svg{margin-bottom:8px}
.tile small{color:var(--muted)}
.mx-bio{padding:24px;line-height:1.6}
.mx-bio img{width:min(38%,300px);float:right;margin:0 0 16px 18px;border-radius:16px}
.mx-bio .btn{margin:4px 6px 4px 0}
.mx-bio small{display:block;color:var(--muted);margin:14px 0}
@media(max-width:520px){.mx-bio{padding:16px}.mx-bio img{width:96px}}
.mx-bio p{margin:12px 0 20px}
.matrix .switch-num{background:none}
.matrix .switch-card-head h2{color:var(--text)}
.matrix .switch-fold,.matrix .switch-sample{border-color:var(--line)}
.matrix .switch-pair{display:flex;flex-direction:column-reverse;gap:12px}
.matrix .switch-output{position:relative;min-height:28vh;background:#06100b}
.matrix .turn.is-user{background:#1b2923;border-color:#304838;margin-left:auto}
.matrix .turn{max-width:90%;width:fit-content;background:#092316}
.matrix .switch-empty{color:var(--muted)}
.matrix .conversation{position:relative;max-height:42vh;overflow:auto}
.matrix .composer .actions{flex-wrap:wrap}
.matrix .composer .btn{font-size:12px}
@media(max-width:680px){
.matrix{padding-inline:12px}
.matrix .switch-header{flex-wrap:wrap;gap:0;min-height:56px;padding-top:10px;margin-bottom:12px}
.matrix .switch-nav{width:100%;justify-content:space-between;gap:0}
.matrix .switch-nav a{font-size:12px}
.mx-grid{grid-template-columns:1fr 1fr;gap:10px}
.tile{padding:14px}
.matrix .switch-tabs .btn{font-size:10px}
.matrix .mx-hero h2{max-width:8ch;font-size:29px}
.matrix .mx-hero p{font-size:12px}
.matrix .mx-hero img{width:64%;object-position:52% center}
.matrix .mx-hero .btn.primary{padding:8px 12px}
.matrix .composer .actions .btn{padding-inline:5px;font-size:11px}
}

/* Approved English Control Center V4 — production scope only. */
.matrix{--action:#bdff79;--line:#303747;--muted:#a0a9ba;--text:#f4f4f8;--inset:#10151e;background:radial-gradient(ellipse at 82% 0%,#233629,transparent 35%),#0b0d13}
.matrix .switch-header{background:transparent;min-height:62px;margin-bottom:12px}
.matrix .switch-id{font-size:clamp(13px,3vw,16px);letter-spacing:.13em}
.matrix .switch-nav{display:none}
.matrix .switch-start #profile-greeting,.matrix .switch-start #profile-focus-label{display:none}
.matrix .mx-hero:before,.matrix .switch-output:before{display:none}
.matrix .mx-hero{min-height:158px;margin:15px 0;background:#1a2030;border-color:#34404f;border-radius:20px;padding:18px}
.matrix .mx-hero h2{font:650 clamp(20px,5vw,30px)/1.2 system-ui;max-width:none;letter-spacing:-.03em}
.matrix .mx-hero p{margin-bottom:13px}.matrix .mx-hero img{width:43%}
.matrix .mx-chat{margin:0 0 9px;border:0;border-radius:20px;background:linear-gradient(112deg,#bbff7d,#7edeb1);color:#10251c;padding:17px;min-height:84px;gap:14px}
.matrix .mx-chat:hover{background:#c9ff99;color:#10251c}
.matrix .mx-chat>svg{flex:none;color:#153626}.matrix .mx-chat>.v4-label{margin:0;color:#10251c}.matrix .mx-chat>.v4-label strong{font-size:19px;color:#10251c}.matrix .mx-chat>.v4-label small{color:#27483b}.matrix .mx-chat>span:last-child{color:#153626}
.v4-greeting{margin:12px 0 15px}.v4-greeting small{font-weight:750;color:#a6db8c;letter-spacing:.13em;font-size:10px}.matrix .v4-greeting h2{font-size:clamp(27px,6vw,43px);line-height:1.13;color:var(--text);margin:7px 0 5px;letter-spacing:-.04em}.v4-greeting p{color:var(--muted)}
.matrix .v4-quick .btn small{color:#a7bba9;font-size:10px;font-weight:450}.v4-quick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px}.matrix .v4-quick .btn{display:flex;flex-direction:column;align-items:flex-start;font-size:12px;text-align:left;background:#17241e;border-color:#3c4d48}
.matrix .v4-heading,.matrix .v4-group h2{font:700 12px system-ui;letter-spacing:.08em;text-transform:uppercase;color:#aeb8c9;margin:21px 0 8px}
.v4-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}.matrix .v4-overview .btn,.v4-overview summary{min-height:53px;padding:8px 3px;text-align:center;display:grid;place-items:center;background:#18202a;border:0;border-radius:12px;font-size:12px;color:#e5eaf2}
.v4-overview .v4-cap p{position:absolute;z-index:3;max-width:250px;padding:10px;background:#1c2330;border:1px solid var(--line);border-radius:8px}
.v4-groups{display:grid;gap:0}.v4-list{border:1px solid #2a3240;border-radius:16px;background:#131821;overflow:hidden}
.v4-item{display:flex;align-items:center;gap:11px;width:100%;padding:11px 12px;min-height:66px;background:transparent;color:var(--text);border:0;border-bottom:1px solid #2a3240;text-align:left;text-decoration:none;list-style:none}
.v4-item:hover,.v4-item:focus-visible{background:#202a35}.v4-item:last-child,.v4-cap:last-child .v4-item{border-bottom:0}
.v4-cap summary{cursor:pointer;list-style:none}.v4-cap summary::-webkit-details-marker{display:none}.v4-cap p{padding:10px 12px;color:#a0a9ba;font-size:13px}
.v4-icon{display:grid;place-items:center;flex:none;width:35px;height:35px;border-radius:10px;background:#293b33;color:#bdff79;font-size:18px}
.v4-label{display:flex;flex-direction:column;gap:2px;min-width:0}.v4-label strong{font-size:14px}.v4-label small{color:#a6b2c5;font-size:11px;overflow-wrap:anywhere}.v4-chevron{margin-left:auto;color:#98b3aa;font-size:22px}
.matrix .switch-tabs{background:#11151ffb;border-color:#303747}.matrix .switch-tabs .btn[aria-selected=true]{background:#29392e;color:#bdff79;text-shadow:none}.matrix .switch-tabs .btn{color:#adb8ca}
.matrix .switch-profile .v4-list{display:grid;gap:7px;padding:10px}
/* In-flow command picker: no overlay beyond the mobile viewport. */
.command-trigger-bar{display:flex;gap:7px;flex-wrap:wrap;align-items:center;min-width:0}
.command-trigger-bar .btn{min-width:44px;min-height:44px;font-size:14px}
.command-suggestions{min-width:0;border:1px solid var(--line);border-radius:12px;padding:7px;background:var(--inset)}
.command-suggestions[hidden]{display:none}
.command-list{display:grid;gap:5px;max-height:min(230px,35vh);overflow-y:auto;overscroll-behavior:contain}
.command-choice{display:flex;flex-direction:column;align-items:flex-start;min-width:0;min-height:44px;width:100%;padding:8px 10px;text-align:left;background:transparent;color:var(--text);border:1px solid var(--line);border-radius:8px;overflow-wrap:anywhere}
.command-choice:hover,.command-choice:focus-visible{background:var(--card,#23352a)}
.command-choice small{color:var(--muted);font-size:12px;line-height:1.35}
.command-status{min-width:0;overflow-wrap:anywhere;color:var(--muted);font-size:.78rem}
.command-status:empty{display:none}

@media(min-width:850px){.v4-groups{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}}
@media(max-width:350px){.matrix .v4-quick .btn,.matrix .v4-overview .btn,.v4-overview summary{font-size:11px}.matrix .switch-tabs .btn{font-size:10px}}

`;

const paths = {
  start:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chat:'M21 11a9 9 0 0 1-13 8l-5 2 1.5-5A9 9 0 1 1 21 11Z M8 11h.2m3.8 0h.2m3.8 0h.2',
  tools:'M4 5h16M4 12h16M4 19h16M8 3v4m8 3v4m-7 3v4',
  anderson:'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
  profile:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
  team:'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3q4 1 4 6',
  code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  plan:'M5 4h14v17H5z M9 2h6v4H9z M8 13l3 3 5-6',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2',
  evolve:'M20 6v5h-5M4 18v-5h5M4 10a8 8 0 0 1 14-4l2 5M20 14a8 8 0 0 1-14 4l-2-5',
  logo:'M12 2C-2 17 10 23 22 17C17 1 3 7 2 17C15 24 26 15 12 2Z M12 7l6 10H6Z',
};
const icon = key => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
function dashboard(link, prompt, canEvolve){
  const item = (glyph, title, detail, action) => {
    const body = '<span class="v4-icon" aria-hidden="true">'+glyph+'</span><span class="v4-label"><strong>'+title+'</strong><small>'+detail+'</small></span><span aria-hidden="true" class="v4-chevron">›</span>';
    return action.href ? link(action.href, body, ' class="v4-item"') :
      '<details class="v4-cap"><summary class="v4-item">'+body+'</summary><p>'+action.note+'</p></details>';
  };
  const group = (title, items) => '<section class="v4-group"><h2>'+title+'</h2><div class="v4-list">'+items.join('')+'</div></section>';
  return `<div class="v4-greeting"><small>ANTIGRAVITY / CONTROL CENTER</small><h2 id="v4-welcome">Welcome, Basterix.</h2><p>What are we building today?</p></div>
    <button class="mx-chat" data-workspace-open="chat">${icon('chat')} <span class="v4-label"><strong>Ask Trinity AI</strong><small>One assistant for your entire workspace.</small><small>Open chat →</small></span><span aria-hidden="true">→</span></button>
    <div class="v4-quick">${link('/learn/hustle?proposal=custom','Find a client ↗<small>Proposal draft</small>',' class="btn"')}${link('/web-builder','Build a website ✧<small>HTML builder</small>',' class="btn"')}</div>
    <div class="mx-hero"><img alt="" src="${face}"><div><small>FACE OF TRINITY</small><h2>Trinity Anderson</h2><p>Virtual AI personality</p><button class="btn primary" data-workspace-open="anderson">Open profile ›</button></div></div>
    <h2 class="v4-heading">AT A GLANCE</h2><div class="v4-overview">
      ${prompt('/tim','Agents')}
      <details class="v4-cap"><summary>Inbox</summary><p>Classic owner session required. ${link('/classic/email-triage','Open Email Triage')}</p></details>
      <details class="v4-cap"><summary>Revenue</summary><p>No verified revenue feed connected here. No balance is inferred.</p></details>
      ${link('/ops','Tasks',' class="btn"')}
    </div>
    <div class="v4-groups">
      ${group('BUILD &amp; EARN',[
        item('↗','Hustle','Proposal draft · no automatic outreach',{href:'/learn/hustle?proposal=custom'}),
        item('✧','AI Studio','Website builder · HTML export',{href:'/web-builder'}),
        item('◎','Domains','Classic owner session required',{note:'Domain catalogue and DNS management are not connected in this workspace. No domain is registered here.'})
      ])}
      ${group('FINANCE',[
        item('▣','Wallet','Read-only training · no live balance',{href:'/modules#wallet'}),
        item('◇','Tetrakis','Planned · no live token connection',{note:'Internal credits, subscriptions and cryptocurrency are not connected in this workspace.'})
      ])}
      ${group('SYSTEM &amp; CONNECTIONS',[
        item('⬡','Trinity Worker','Operations and evidence',{href:'/ops'}),
        item('⟳','Self Evolve','Development review · no self-deploy',canEvolve ? {href:'/academy/evolve'} : {note:'Verified founding owner required for the Academy / Evolve review.'}),
        item('↔','Connectors','Connection catalogue · authorization required',{href:'/settings'}),
        item('♫','Voice &amp; Calls','Voice chat · device dialling only',{href:'/voice'})
      ])}
    </div>
    <details class="switch-fold"><summary>Agent shortcuts</summary><div class="switch-misc">${prompt('/agent neo ','Neo · development')}${prompt('/agent planner ','Planner · tasks')}</div></details>`;
}

export function renderPortal(prefix, mode, lessons, escape, { foundingOwner = false } = {}) {
  const local = mode === 'local-training';
  const production = mode === 'access-portal';
  const canEvolve = production && foundingOwner === true;
  const label = production ? 'Production' : local ? 'Lokálne' : 'Tréning';
  const link = (href, title, extra = '') => '<a href="' + prefix + href + '"' + extra + '>' + title + '</a>';
  const ownerLinks = local ? '' : production ? '' : link('/modules', 'Moduly') + link('/ops', 'Prevádzka') + link('/settings', 'Nastavenia');
  const prompt = (value, label) => '<button class="btn" type="button" data-compose="' + escape(value) + '">' + escape(label) + '</button>';
  const moduleLink = (href, title, detail) => link(href, escape(title) + '<small>' + escape(detail) + '</small>', ' class="switch-module btn"');
  const tabs = production ? ['chat','start','anderson','profile','settings'] : ['start','chat','tools','profile'];
  const labels = production ? ['Chat','Dashboard','Anderson','Profile','Settings'] : ['Štart','Chat','Nástroje','Profil'];
  if (canEvolve) { tabs.push('evolve'); labels.push('Evolve'); }
  const toolRack = `      <section class="switch-card switch-rack" id="nastroje" aria-labelledby="rack-title">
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
`;
  const markup = `<div class="switchboard${production ? ' matrix' : ''}">
    <header class="switch-header">
      ${link(production ? '/workspace' : '/', production ? icon('logo')+' Antigravity' : '<span class="switch-mark" aria-hidden="true">T</span> Trinity', ' class="switch-id" aria-current="page"')}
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
      <div class="switch-tabs${canEvolve ? ' evolve-enabled' : ''}" role="tablist" aria-label="Pracovisko Trinity" hidden>
        ${tabs.map((tab, i) => '<button class="btn" type="button" id="workspace-tab-' + tab + '" role="tab" data-workspace-tab="' + tab + '" aria-controls="workspace-' + tab + '" aria-selected="false" tabindex="-1">' + (production ? icon(tab) : '') + labels[i] + '</button>').join('')}
      </div>
      <section class="switch-start" id="workspace-start" role="tabpanel" data-workspace-panel aria-labelledby="workspace-tab-start" hidden>
        <h2 id="profile-greeting">Vyber, na čom chceš pracovať.</h2>
        <p id="profile-focus-label"></p>
${production ? dashboard(link,prompt,canEvolve)+`<div class="switch-misc">${link('/modules','More tools and modules',' class="btn"')}</div>` : `        <p>Začni rozhovor, otvor si nástroje alebo si nastav pracovný profil.</p>
        <div class="switch-start-actions">
          <button type="button" class="btn" data-workspace-open="chat" disabled>Otvoriť chat <b aria-hidden="true">→</b></button>
          <button type="button" class="btn" data-workspace-open="tools" disabled>Otvoriť nástroje <b aria-hidden="true">→</b></button>
          <button type="button" class="btn" data-workspace-open="profile" disabled>Nastaviť profil <b aria-hidden="true">→</b></button>
        </div>
`}
      </section>
      ${production ? `<section class="mx-bio" id="workspace-anderson" role="tabpanel" data-workspace-panel aria-labelledby="workspace-tab-anderson" hidden>
        <img src="${face}" alt="Portrét AI modelky Trinity Anderson">
        <h2>Trinity Anderson</h2>
        <p>I'm Trinity, the AI model and face of this project. I bring the team's ideas together and help you decide what to build next.</p>
        <p>I design AI systems, write code and evaluate marketing and financial scenarios. Ask me about robotics, biomedical research or the limits of AI consciousness.</p>
        <small>Fictional AI persona · Super Master Admin is a character role. My PhD in AI systems is fictional.</small>
        ${prompt('/agent anderson ', 'Ask Anderson')}
        ${prompt('/agent anderson Design an AI system for ', 'AI architecture')}
        ${prompt('/agent anderson kampan ', 'Campaign metrics')}
        <small>Enter ad spend and revenue in cents, then new customers. Example: 5000 20000 10.</small>
      </section>` : ''}
      <div class="switch-pair" id="workspace-chat" role="tabpanel" aria-labelledby="workspace-tab-chat" data-workspace-panel>
        <section class="switch-card" aria-labelledby="input-title">
          <div class="switch-card-head"><span class="switch-num" aria-hidden="true">01</span><h2 id="input-title">Napíš Trinity</h2></div>
          <form class="composer" id="chat">
            <label for="message">Zadanie</label>
            <textarea id="message" rows="3" required maxlength="4000" placeholder="${production ? 'Napíš Trinity…' : 'Napríklad: Vytvor web pre moju dielňu…'}" aria-describedby="chat-privacy command-status"></textarea>
            <div class="command-trigger-bar">
              <button type="button" class="btn" data-command-prefix="/" aria-label="Príkazy" aria-controls="command-suggestions" aria-expanded="false">/</button>
              ${production ? '<button type="button" class="btn" data-command-prefix="@" aria-label="Poradné roly" aria-controls="command-suggestions" aria-expanded="false">@</button>' : ''}
            </div>
            <section id="command-suggestions" class="command-suggestions" aria-label="Možnosti príkazov" data-command-owner="${foundingOwner ? 'true' : 'false'}" data-command-mode="${mode}" hidden>
              <div id="command-list" class="command-list"></div>
            </section>
            <p class="command-status" id="command-status" role="status" aria-live="polite"></p>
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
          <div class="switch-card-head"><span class="switch-num" aria-hidden="true">02</span><h2 id="output-title">${production ? icon('logo')+' Trinity' : 'Rozhovor a výsledky'}</h2></div>
          ${production ? `<div class="mx-shortcuts"><button class="btn" data-workspace-open="start">Dashboard</button>${prompt('/agent backend ', 'Kódovanie')}${prompt('/agent qa ', 'Kontrola')}${prompt('/agent architect ', 'Architekt')}</div>` : ''}
          <div class="conversation">
            <p class="switch-empty">${production ? 'Ahoj, som Trinity. Čo dnes vytvoríme?' : 'Po odoslaní sa tu zobrazí odpoveď alebo výsledok nástroja.'}</p>
            <div class="turns" id="turns" aria-label="Predchádzajúce správy"></div>
            <p class="turn" id="result" aria-live="polite" aria-atomic="true"></p>
          </div>
        </section>
      </div>
      ${production ? '' : `<section id="workspace-tools" role="tabpanel" aria-labelledby="workspace-tab-tools" data-workspace-panel>${toolRack}</section>`}
      ${canEvolve ? `<section class="switch-profile" id="workspace-evolve" role="tabpanel" aria-labelledby="workspace-tab-evolve" data-workspace-panel hidden>
        <h2>Academy / Evolve</h2>
        <p>Owner-only development review. Review actual task records and the practical Coding School curriculum; no automatic execution.</p>
        ${link('/academy/evolve','Open verified development review',' class="btn"')}
      </section>` : ''}
      ${production ? `<section class="switch-profile" id="workspace-settings" role="tabpanel" aria-labelledby="workspace-tab-settings" data-workspace-panel hidden>
        <h2>Settings</h2><p>Manage your workspace preferences and review connection status. Account permissions remain protected by Cloudflare Access.</p>
        <div class="v4-list">
          ${link('/settings','Account &amp; connection settings',' class="btn"')}
          <button type="button" class="btn" data-compose="/open ">Workroom · prepare a browser link</button>
          <p>Opens only on your click. Existing site sessions stay in your browser.</p>
          <div id="workroom-sites"><p>Recent site origins in this tab (not account sessions).</p><ul id="workroom-list"></ul><button type="button" class="btn" id="workroom-clear">Clear site list</button></div>
          <button type="button" class="btn" data-compose="/verify-tools">Trainer · check tools</button>
          <p>Runs the existing read-only checks when you send the command. No model call by default.</p>
          <label for="workspace-language">Navigation language / Jazyk navigácie</label>
          <select id="workspace-language"><option value="en">English</option><option value="sk">Slovenčina</option></select>
          <p>Changes main navigation and chat controls; linked tools may retain their original language.</p>
          ${link('/modules','Available modules and access limits',' class="btn"')}
          ${link('/ops','Operations and approvals',' class="btn"')}
          ${link('/school','Trinity School &amp; Training',' class="btn"')}
          ${link('/handbook','Trinity handbook',' class="btn"')}
          <button type="button" class="btn" data-workspace-open="profile">Account profile preferences</button>
        </div><details class="switch-fold"><summary>Advanced tools</summary>${toolRack}</details></section>` : ''}
      <section class="switch-profile" id="workspace-profile" role="tabpanel" aria-labelledby="workspace-tab-profile" data-workspace-panel hidden>
        <h2>Pracovný profil</h2>
        ${local ? `<p id="profile-local-note">Profily aj zameranie ostávajú v tomto prehliadači. Nejde o účty, oprávnenia ani oddelené histórie chatu. Na zdieľanom zariadení používaj iba prezývku.</p>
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
        </form>` : `<p>Manage preferences for your verified account. No privileges are changed.</p>
        ${link('/account/profile','Open my saved account profile',' class="btn"')}
        <p>Use /profile in chat to read your saved preferences.</p>`}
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
  return production ? englishWorkspace(markup) : markup;

}

const englishLabels = {"Príkazy":"Commands","Poradné roly":"Advisory roles","Možnosti príkazov":"Command options","Zadaj úlohu, použi nástroj alebo začni rozhovor.": "Set a goal, use a tool or start a conversation.", "Hlavná navigácia": "Main navigation", "Príručka Trinity": "Trinity handbook", "Pracovisko Trinity": "Trinity workspace", "Vyber, na čom chceš pracovať.": "Welcome, Basterix.", "Portrét AI modelky Trinity Anderson": "Portrait of AI personality Trinity Anderson", "Fiktívna AI modelka a tvár Trinity. Spája technológie, módu a digitálnu tvorbu.": "Virtual AI personality and face of Trinity. Technology, fashion and digital creation.", "Pripraviť návrh príspevku": "Prepare content draft", "Napíš Trinity…": "Message Trinity…", "Napíš Trinity": "Message Trinity", "Zadanie": "Message", "Overiť PC": "Check PC", "Vymazať kontext": "Clear context", "Odoslať →": "Send →", "Chat používa posledné tri výmeny z tejto karty. Skratky sa samy neodosielajú.": "Chat uses the last three exchanges from this tab. Shortcuts do not submit automatically.", "Vyskúšaj príklad": "Try a sample", "Ťuknutím vložíš zadanie. Odoslanie je na tebe.": "Choose an example to add it to the message. You decide when to send.", "Výpočet bez lomky": "Quick calculation", "Návrh webu": "Website draft", "Rozhovor a výsledky": "Conversation and results", "Kódovanie": "Coding", "Kontrola": "Review", "Architekt": "Architect", "Ahoj, som Trinity. Čo dnes vytvoríme?": "Hello, I am Trinity. What are we building today?", "Predchádzajúce správy": "Previous messages", "Panel nástrojov": "Tools", "Rýchly prístup k nástrojom": "Tool shortcuts", "Overiť nástroje": "Check tools", "Čas servera": "Server time", "Kalkulačka": "Calculator", "Pôvodná Trinity": "Original Trinity", "Historický archív": "History archive", "Verejný GitHub": "Public GitHub", "Verejná stránka": "Public website", "Vytvorí HTML": "Creates HTML", "Návrh ponuky": "Proposal draft", "Súkromná poznámka": "Private note", "Šifruje v zariadení": "Encrypted on device", "Pracovný profil": "Workspace profile", "Profily aj zameranie ostávajú v tomto prehliadači. Nejde o účty, oprávnenia ani oddelené histórie chatu. Na zdieľanom zariadení používaj iba prezývku.": "Profiles and focus are stored in this browser. They are not accounts, permissions or separate chat histories. Use a nickname on a shared device.", "Vyber pracovný profil": "Choose workspace profile", "Prezývka": "Nickname", "Zameranie": "Focus", "Bez zamerania": "No focus", "Tvorba": "Building", "Výskum": "Research", "Biznis": "Business", "Vytvoriť profil": "Create profile", "Nový profil": "New profile", "Odstrániť profil": "Remove profile", "Prevádzka a doplnkové ovládanie": "Operations and controls", "Stav zatiaľ neoverený.": "Status not verified.", "Signál z PC nepotvrdzuje možnosť spúšťať príkazy. Súkromná poznámka šifruje text v zariadení; nejde o chat.": "A PC signal does not confirm command execution. Private notes encrypt text on the device; they are not chat.", "Podrobný stav PC": "Detailed PC status", "Telefón a SIM": "Phone and SIM", "Hlasový rozhovor": "Voice chat", "Hlas Trinity": "Trinity voice", "Jazyk diktovania a prehrávania": "Dictation and playback language", "Slovenčina": "Slovak", "Diktovať": "Dictate", "Prečítať odpoveď": "Read reply", "Diktovanie spracúva prehliadač a môže použiť svoju hlasovú službu. Do chatu odošleš len text, až keď to potvrdíš.": "Dictation is processed by your browser and may use its speech service. Only text is sent after you confirm.", "Overiť": "Verify", "Čítať": "Read", "Vytvoriť": "Create"};
const orderedEnglishLabels = Object.entries(englishLabels).sort((a,b)=>b[0].length-a[0].length);
function englishWorkspace(markup){
  function translate(text){return orderedEnglishLabels.reduce((out,[sk,en])=>out.replaceAll(sk,en),text);}
  return markup.replace(/>([^<>]+)</g, (_,text)=>'>'+translate(text)+'<').replace(/\b(aria-label|alt|placeholder)="([^"]*)"/g,(_,attr,text)=>attr+'="'+translate(text)+'"');
}
