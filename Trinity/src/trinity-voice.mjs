// Serve source verbatim; bundling must not add free variables to browser code.
export const trinityVoiceClient = String.raw`function installTrinityVoice({ document, window, field, isBusy }) {
  const unavailable = () => ({ reset() {}, setReply() {} });
  if (!window || typeof document.getElementById !== 'function') return unavailable();
  const language = document.getElementById('voice-language');
  const mic = document.getElementById('voice-dictate');
  const play = document.getElementById('voice-play');
  const status = document.getElementById('voice-status');
  if (!language || !mic || !play || !status) return unavailable();
  const speech = window.speechSynthesis;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null, utterance = null, reply = '', watchdog;
  function activeLanguage() { return language.value === 'en-GB' ? 'en-GB' : 'sk-SK'; }
  function stopMic() {
    if (!recognition) return;
    const previous = recognition; recognition = null;
    try { previous.abort(); } catch {}
    mic.textContent = 'Diktovať';
  }
  function stopAudio() {
    if (!utterance) return;
    utterance = null; window.clearTimeout(watchdog);
    try { speech.cancel(); } catch {}
    play.textContent = 'Prečítať odpoveď';
  }
  function clearReply() {
    stopAudio();
    reply = '';
    play.disabled = true;
  }
  if (!Recognition) {
    mic.disabled = true;
    mic.title = 'Tento prehliadač diktovanie nepodporuje. Použi klávesnicu.';
  }
  language.addEventListener('change', () => { stopMic(); stopAudio(); status.textContent = ''; });
  if (Recognition) mic.addEventListener('click', () => {
    if (recognition) { stopMic(); status.textContent = 'Diktovanie zastavené.'; return; }
    if (isBusy()) return;
    stopAudio();
    let attempt;
    try {
      attempt = new Recognition();
      recognition = attempt;
      attempt.lang = activeLanguage();
      attempt.continuous = false; attempt.interimResults = false;
      attempt.onresult = (event) => {
        if (recognition !== attempt || isBusy()) return;
        const text = event.results?.[event.resultIndex]?.[0]?.transcript?.trim();
        if (!text) return;
        field.value = [field.value.trim(), text].filter(Boolean).join(' ').slice(0, 4000);
        field.focus();
        status.textContent = 'Skontroluj text a stlač Odoslať.';
      };
      attempt.onerror = () => {
        if (recognition !== attempt) return;
        stopMic();
        status.textContent = 'Diktovanie sa nepodarilo. Skús klávesnicu.';
      };
      attempt.onend = () => {
        if (recognition !== attempt) return;
        recognition = null;
        mic.textContent = 'Diktovať';
        if (status.textContent === 'Počúvam…') status.textContent = 'Diktovanie skončilo.';
      };
      status.textContent = 'Počúvam…';
      mic.textContent = 'Zastaviť diktovanie';
      attempt.start();
    } catch { stopMic(); status.textContent = 'Mikrofón nie je dostupný. Skús klávesnicu.'; }
  });
  const canPlay = Boolean(speech && window.SpeechSynthesisUtterance);
  if (!canPlay) play.title = 'Prehrávanie hlasu nie je v tomto prehliadači dostupné.';
  play.addEventListener('click', () => {
    if (utterance) { stopAudio(); status.textContent = 'Prehrávanie zastavené.'; return; }
    if (!canPlay || !reply || isBusy()) return;
    stopMic();
    const lang = activeLanguage();
    const voices = speech.getVoices().filter(v => v.lang.slice(0, 2).toLowerCase() === lang.slice(0, 2));
    const voice = voices.find(v => v.localService) ?? voices[0];
    if (!voice) {
      status.textContent = lang === 'sk-SK'
        ? 'Slovenský hlas nie je dostupný. Text zostáva v slovenčine.'
        : 'Anglický hlas nie je dostupný. Text môžeš čítať na obrazovke.';
      return;
    }
    const next = new window.SpeechSynthesisUtterance(reply);
    next.lang = voice.lang; next.voice = voice; next.rate = 0.94;
    utterance = next;
    play.textContent = 'Zastaviť prehrávanie';
    status.textContent = 'Spúšťam prehrávanie…';
    function finish(note) {
      if (utterance !== next) return;
      window.clearTimeout(watchdog);
      utterance = null;
      play.textContent = 'Prečítať odpoveď';
      status.textContent = note;
    }
    next.onstart = () => {
      if (utterance === next) { window.clearTimeout(watchdog); status.textContent = 'Prehrávam odpoveď.'; }
    };
    next.onend = () => finish('Prehrávanie skončilo.');
    next.onerror = () => finish('Prehrávanie sa nepodarilo.');
    watchdog = window.setTimeout(() => { if (utterance === next) { stopAudio(); status.textContent = 'Prehrávanie sa nespustilo.'; } }, 5000);
    try { speech.speak(next); } catch { finish('Prehrávanie sa nepodarilo.'); }
  });
  return {
    reset() { stopMic(); clearReply(); status.textContent = ''; },
    setReply(text) {
      clearReply();
      reply = typeof text === 'string' ? text.trim().slice(0, 8000) : '';
      play.disabled = !canPlay || !reply;
    },
  };
}
`;
