import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { handlePrivateNote, encryptPrivateNote, decryptPrivateNote } from '../src/rebuild-private-note.mjs';

const passphrase = 'dlhá silná skúšobná fráza';
const sample = 'Súkromný text. Ďalší riadok:\n🗝️';
const request = (path, method = 'GET') => {
  const req = new Request('https://auru.dev/trinity-rebuild' + path, { method });
  return handlePrivateNote(req, new URL(req.url), '/trinity-rebuild');
};

test('note encrypts and decrypts with a new salt and nonce each time', async () => {
  const first = await encryptPrivateNote(sample, passphrase);
  const second = await encryptPrivateNote(sample, passphrase);
  assert.notEqual(JSON.parse(first).salt, JSON.parse(second).salt);
  assert.notEqual(JSON.parse(first).iv, JSON.parse(second).iv);
  assert.ok(!first.includes(sample));
  assert.equal(await decryptPrivateNote(first, passphrase), sample);
});

test('rejects wrong passphrase, tampered tag, unknown version and out-of-bounds inputs', async () => {
  const sealed = await encryptPrivateNote(sample, passphrase);
  await assert.rejects(decryptPrivateNote(sealed, 'dlhá nesprávna skúšobná fráza'));
  const envelope = JSON.parse(sealed);
  const tampered = { ...envelope, data: (envelope.data[0] === 'A' ? 'B' : 'A') + envelope.data.slice(1) };
  await assert.rejects(decryptPrivateNote(JSON.stringify(tampered), passphrase));
  await assert.rejects(decryptPrivateNote(JSON.stringify({ ...envelope, v: '1' }), passphrase));
  await assert.rejects(decryptPrivateNote(JSON.stringify({ ...envelope, salt: 3 }), passphrase));
  await assert.rejects(decryptPrivateNote('A'.repeat(24001), passphrase));
  await assert.rejects(encryptPrivateNote('é'.repeat(8193), passphrase));
  await assert.rejects(encryptPrivateNote(sample, 'krátka'));
});

test('GET routes serve no-store with a network-blocking policy; browser script performs roundtrip', async () => {
  const page = request('/private-note/');
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.match(page.headers.get('content-security-policy'), /default-src 'none'.*connect-src 'none'.*form-action 'none'/);
  assert.match(await page.text(), /nie je služba na bezpečné posielanie správ/);
  assert.equal(request('/private-note/', 'POST').status, 405);
  assert.equal(request('/private-note/api'), null);

  const fields = new Map();
  const document = { querySelector(id) {
    if (!fields.has(id)) fields.set(id, { value: '', disabled: false, addEventListener(_type, callback) { this.click = callback; } });
    return fields.get(id);
  } };
  const script = await request('/private-note/app.js').text();
  vm.runInNewContext(script, {
    document, crypto, btoa, atob, TextEncoder, TextDecoder, Uint8Array,
    fetch() { assert.fail('unexpected network request'); },
  });
  document.querySelector('#note-input').value = sample;
  document.querySelector('#phrase').value = passphrase;
  await document.querySelector('#encrypt-note').click();
  assert.equal(document.querySelector('#phrase').value, '');
  document.querySelector('#note-input').value = document.querySelector('#note-output').value;
  document.querySelector('#phrase').value = passphrase;
  await document.querySelector('#decrypt-note').click();
  assert.equal(document.querySelector('#note-output').value, sample);
  document.querySelector('#clear-note').click();
  assert.equal(document.querySelector('#note-input').value, '');
  assert.equal(document.querySelector('#note-output').value, '');
});
