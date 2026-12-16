const headers = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };
const csp = "default-src 'none'; script-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
const maxText = 16384;
const maxEnvelope = 24000;
const iterations = 600000;
const algorithm = 'AES-GCM';
const encoder = new TextEncoder();
const context = encoder.encode('trinity-private-note-v1/PBKDF2-SHA256/600000/AES-256-GCM');
const error = () => Error('invalid-note');
function encodeBytes(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function decodeBytes(encoded, minimum, maximum) {
  if (typeof encoded !== 'string' || encoded.length > Math.ceil(maximum * 4 / 3) ||
      !/^[a-zA-Z0-9_-]+$/.test(encoded) || encoded.length % 4 === 1) throw error();
  const bytes = Uint8Array.from(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  if (bytes.length < minimum || bytes.length > maximum || encodeBytes(bytes) !== encoded) throw error();
  return bytes;
}
async function keyFromPassphrase(passphrase, salt) {
  if (typeof passphrase !== 'string' || passphrase.length > 512) throw error();
  const bytes = encoder.encode(passphrase);
  if (bytes.length < 16 || bytes.length > 512 || !passphrase.trim()) throw error();
  const base = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base, { name: algorithm, length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptPrivateNote(text, passphrase) {
  if (typeof text !== 'string' || text.length > maxText) throw error();
  const plaintext = encoder.encode(text);
  if (!plaintext.length || plaintext.length > maxText) throw error();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFromPassphrase(passphrase, salt);
  const bytes = new Uint8Array(await crypto.subtle.encrypt({
    name: algorithm, iv, additionalData: context, tagLength: 128,
  }, key, plaintext));
  return JSON.stringify({ v: 1, salt: encodeBytes(salt), iv: encodeBytes(iv), data: encodeBytes(bytes) });
}
export async function decryptPrivateNote(envelope, passphrase) {
  if (typeof envelope !== 'string' || envelope.length > maxEnvelope) throw error();
  const value = JSON.parse(envelope);
  if (!value || Array.isArray(value) || typeof value !== 'object' ||
      Object.keys(value).length !== 4 || value.v !== 1) throw error();
  const { salt, iv, data } = value;
  const saltBytes = decodeBytes(salt, 16, 16);
  const ivBytes = decodeBytes(iv, 12, 12);
  const ciphertext = decodeBytes(data, 17, maxText + 16);
  const key = await keyFromPassphrase(passphrase, saltBytes);
  const bytes = await crypto.subtle.decrypt({
    name: algorithm, iv: ivBytes, additionalData: context, tagLength: 128,
  }, key, ciphertext);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
function connectUI() {
  const input = document.querySelector('#note-input');
  const phrase = document.querySelector('#phrase');
  const output = document.querySelector('#note-output');
  const status = document.querySelector('#note-status');
  const encrypt = document.querySelector('#encrypt-note');
  const decrypt = document.querySelector('#decrypt-note');
  const clear = document.querySelector('#clear-note');
  let generation = 0;
  async function run(action) {
    if (encrypt.disabled) return;
    encrypt.disabled = decrypt.disabled = true;
    const runId = ++generation;
    status.textContent = 'Spracúvam v prehliadači…';
    output.value = '';
    try {
      const result = await action(input.value, phrase.value);
      if (runId === generation) {
        output.value = result;
        status.textContent = 'Hotovo. Výsledok môžeš skopírovať ručne.';
      }
    } catch {
      if (runId === generation) status.textContent = 'Skontroluj vstup, dĺžku a prístupovú frázu.';
    } finally {
      if (runId === generation) phrase.value = '';
      encrypt.disabled = decrypt.disabled = false;
    }
  }
  encrypt.addEventListener('click', () => run(encryptPrivateNote));
  decrypt.addEventListener('click', () => run(decryptPrivateNote));
  clear.addEventListener('click', () => {
    generation++;
    input.value = phrase.value = output.value = '';
    status.textContent = 'Polia sú vymazané.';
  });
}
const script = [
  // Wrangler can add esbuild's keep-names helper inside serialized functions.
  'const __name=(fn)=>fn;',
  'const maxText=' + maxText + ', maxEnvelope=' + maxEnvelope + ', iterations=' + iterations + ';',
  'const algorithm="AES-GCM", encoder=new TextEncoder();',
  'const context=new Uint8Array(' + JSON.stringify(Array.from(context)) + ');',
  'const error=()=>Error("invalid-note");',
  ...[encodeBytes, decodeBytes, keyFromPassphrase, encryptPrivateNote, decryptPrivateNote, connectUI].map((fn) => fn.toString()),
  'connectUI();',
].join('\n');

export function handlePrivateNote(request, url, prefix) {
  if (prefix !== '' && prefix !== '/trinity-rebuild') return null;
  const base = prefix + '/private-note/';
  if (url.pathname !== base && url.pathname !== base + 'app.js') return null;
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, allow: 'GET' } });
  if (url.pathname === base + 'app.js') return new Response(script, {
    headers: { ...headers, 'content-type': 'application/javascript; charset=utf-8' },
  });
  const html = '<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Súkromná poznámka Trinity</title><main><p><a href="../">Späť na Trinity</a></p><h1>Zašifrovaná poznámka</h1><p>Šifrovanie a dešifrovanie prebieha v tejto karte. Trinity nič neukladá ani neodosiela. Toto nie je služba na bezpečné posielanie správ.</p><p>Použi samostatnú silnú prístupovú frázu s najmenej 16 znakmi, nie heslo do Trinity. Bez frázy Trinity poznámku neobnoví. Dešifrovaný text je v karte viditeľný.</p><p><label for="note-input">Text alebo zašifrovaný zápis</label><br><textarea id="note-input" rows="8" cols="32" maxlength="24000" spellcheck="false" autocomplete="off"></textarea></p><p><label for="phrase">Prístupová fráza</label><br><input id="phrase" type="password" maxlength="512" autocomplete="off"></p><p><button id="encrypt-note" type="button">Zašifrovať</button> <button id="decrypt-note" type="button">Dešifrovať</button> <button id="clear-note" type="button">Vymazať polia</button></p><p id="note-status" aria-live="polite"></p><p><label for="note-output">Výsledok</label><br><textarea id="note-output" rows="8" cols="32" readonly></textarea></p></main><script src="app.js?v=2" defer></script></html>';
  return new Response(html, { headers: { ...headers, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp } });
}
