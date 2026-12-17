// Device handoff is a client action, not an operator integration.
export const phoneClient = String.raw`
const input = document.getElementById('phone-target');
const dial = document.getElementById('phone-dial');
const status = document.getElementById('phone-feedback');
function updateDial() {
  const raw = input.value.trim();
  const number = raw.replace(/[ ()-]/g, '');
  const valid = raw.length <= 48 && /^\+[1-9][0-9]{7,14}$/.test(number);
  if (!valid) {
    dial.removeAttribute('href');
    dial.hidden = true;
    status.textContent = raw ? 'Použi celé číslo v medzinárodnom formáte, napríklad s +421.' : '';
    return;
  }
  dial.href = 'tel:' + number;
  dial.hidden = false;
  status.textContent = 'Číslo je pripravené. Hovor nespúšťam.';
}
input.addEventListener('input', updateDial);
window.addEventListener('pagehide', () => { input.value = ''; updateDial(); });
updateDial();
`;
const ownerModes = new Set(['access-portal','access-training','local-training']);
export function phonePanel(prefix, mode) {
  if (!ownerModes.has(mode)) return '';
  return '<div class="ops phone-panel"><nav><a href="'+prefix+'/">Späť do Signal Room</a></nav>'+
    '<h1>Telefón a SIM</h1><p>Trinity môže otvoriť vytáčanie na tomto zariadení. Na Honore si hovor potvrdíš v aplikácii Telefón a podľa nastavenia vyberieš SIM.</p>'+
    '<section><h2>Otvoriť vytáčanie</h2><label for="phone-target">Telefónne číslo vrátane predvoľby</label>'+
    '<input id="phone-target" type="tel" inputmode="tel" placeholder="+421…" maxlength="48" autocomplete="off" spellcheck="false">'+
    '<p id="phone-feedback" role="status" aria-live="polite"></p>'+
    '<a id="phone-dial" class="btn" hidden>Otvoriť v aplikácii Telefón</a>'+
    '<p>Číslo neopúšťa túto stránku, kým neotvoríš vytáčanie. Trinity ho neposiela na server ani neukladá.</p></section>'+
    '<section><h2>Čo nie je pripojené</h2><p>O2/eSIM: nepripojené. Trinity nevidí čísla SIM, SMS ani históriu hovorov. Nevie vybrať eSIM, overiť výsledok hovoru ani sama telefonovať z cloudu.</p></section>'+
    '<script src="'+prefix+'/assets/phone.js" defer></script></div>';
}
