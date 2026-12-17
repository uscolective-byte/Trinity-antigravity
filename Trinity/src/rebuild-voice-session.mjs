export const voiceSessionClient = String.raw`
const start = document.getElementById('voice-turn');
const stop = document.getElementById('voice-stop');
const replay = document.getElementById('voice-replay');
const language = document.getElementById('session-language');
const status = document.getElementById('session-status');
const heard = document.getElementById('session-heard');
const answer = document.getElementById('session-answer');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const speech = window.speechSynthesis;
let attempt, request, micTimer, requestTimer, speaking, last = '', lastLanguage = 'sk-SK';
function cancel(note) {
  const priorMic = attempt; const priorRequest = request; const priorVoice = speaking;
  attempt = request = speaking = undefined;
  clearTimeout(micTimer); clearTimeout(requestTimer);
  if (priorMic) { try { priorMic.abort(); } catch {} }
  if (priorRequest) priorRequest.abort();
  if (priorVoice) { try { speech.cancel(); } catch {} }
  if (note) status.textContent = note;
}
function say(text, locale) {
  if (!speech || !window.SpeechSynthesisUtterance) { status.textContent = 'Hlas tu nie je dostupný. Odpoveď je nižšie.'; return; }
  const voices = speech.getVoices();
  const voice = voices.find(v => v.localService && v.lang.toLowerCase().startsWith(locale.slice(0,2)));
  if (!voice) { status.textContent = 'Na tomto zariadení chýba miestny hlas pre zvolený jazyk. Text zostáva nižšie.'; return; }
  const next = new window.SpeechSynthesisUtterance(text); next.lang = voice.lang; next.voice = voice; speaking = next;
  next.onend = () => { if (speaking === next) { speaking = undefined; status.textContent = 'Môžeš povedať ďalšiu vetu.'; } };
  next.onerror = () => { if (speaking === next) { speaking = undefined; status.textContent = 'Zvuk sa nespustil. Odpoveď je nižšie.'; } };
  status.textContent = 'Prehrávam odpoveď…';
  try { speech.speak(next); } catch { next.onerror(); }
}
async function respond(text, locale) {
  const active = new AbortController(); request = active;
  requestTimer = setTimeout(() => {
    if (request === active) cancel('Trinity neodpovedala načas. Skús ešte raz.');
  }, 20000);
  heard.textContent = text; status.textContent = 'Trinity odpovedá…';
  try {
    const res = await fetch(new URL('./api/voice/chat',location.href), {
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({message:text}),signal:active.signal,
    });
    const data = await res.json();
    if (request !== active) return;
    if (!res.ok || data.status !== 'generated-text' || typeof data.text !== 'string' || !data.text.trim()) {
      status.textContent = 'Hlasová odpoveď teraz nie je dostupná. Skús textový chat.'; return;
    }
    last = data.text.trim().slice(0,2000); lastLanguage = locale;
    answer.textContent = last; replay.disabled = false;
    say(last,locale);
  } catch {
    if (request === active) status.textContent = 'Odpoveď sa nepodarilo načítať.';
  } finally { if (request === active) { request = undefined; clearTimeout(requestTimer); } }
}
if (!Recognition) { start.disabled = true; status.textContent = 'Tento prehliadač nepodporuje rozpoznávanie reči.'; }
start.addEventListener('click', () => {
  if (!Recognition) return;
  cancel(); last = ''; heard.textContent = ''; answer.textContent = ''; replay.disabled = true;
  const locale = language.value === 'en-GB' ? 'en-GB' : 'sk-SK';
  try {
    const mic = new Recognition(); attempt = mic; mic.lang = locale;
    mic.interimResults = false; mic.continuous = false; mic.maxAlternatives = 1;
    mic.onresult = e => {
      if (attempt !== mic) return;
      const result = e.results?.[e.resultIndex];
      if (!result?.isFinal) return;
      const text = result[0]?.transcript?.trim().slice(0,1000);
      if (!text) return;
      cancel(); void respond(text,locale);
    };
    mic.onerror = () => { if (attempt === mic) cancel('Mikrofón je nedostupný alebo nemá povolenie.'); };
    mic.onend = () => { if (attempt === mic) cancel('Nič som nezachytila. Stlač tlačidlo a skús znova.'); };
    micTimer = setTimeout(()=>{if(attempt===mic) cancel('Počúvanie skončilo. Stlač tlačidlo a skús znova.');},12000);
    status.textContent = 'Počúvam jednu vetu…'; mic.start();
  } catch { cancel('Mikrofón sa nepodarilo spustiť.'); }
});
stop.addEventListener('click',()=>cancel('Rozhovor zastavený.'));
replay.addEventListener('click',()=>{if(last){cancel();say(last,lastLanguage);}});
window.addEventListener('pagehide',()=>cancel());
`;

export function voiceSessionPanel(prefix) {
  return '<div class="ops"><nav><a href="'+prefix+'/">Späť do Signal Room</a></nav>'+
    '<h1>Hlasový rozhovor s Trinity</h1><p>Nie je to telefonát na číslo. Stlač tlačidlo, povedz jednu vetu a počkaj na odpoveď. Ďalšiu vetu spustíš znova tlačidlom.</p>'+
    '<section><label for="session-language">Jazyk reči a prehrávania</label>'+
    '<select id="session-language"><option value="sk-SK">Slovenčina</option><option value="en-GB">English</option></select>'+
    '<div class="actions"><button type="button" class="btn" id="voice-turn">Povedať vetu</button>'+
    '<button type="button" class="btn" id="voice-stop">Stop</button>'+
    '<button type="button" class="btn" id="voice-replay" disabled>Prehrať znova</button></div>'+
    '<p id="session-status" role="status" aria-live="polite"></p>'+
    '<p>Prehliadač môže na rozpoznávanie použiť svoju hlasovú službu. Trinity dostane iba text rozpoznanej vety. Výstup používa iba miestny hlas, ak je k dispozícii. Tento režim nevykonáva nástroje ani neuchováva prepis v zariadení.</p></section>'+
    '<section><h2>Zachytená veta</h2><p id="session-heard"></p><h2>Odpoveď Trinity</h2><p id="session-answer" aria-live="polite"></p></section>'+
    '<script src="'+prefix+'/assets/voice-session.js" defer></script></div>';
}
