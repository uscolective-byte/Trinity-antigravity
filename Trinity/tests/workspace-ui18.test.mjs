import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const html=await readFile(new URL('../public/assistant/chat.html',import.meta.url),'utf8');
const css=await readFile(new URL('../public/assistant/mobile.css',import.meta.url),'utf8');
const js=await readFile(new URL('../public/assistant/chat.js.txt',import.meta.url),'utf8');
test('Workspace 18 preserves existing view and form contracts',()=>{
 for(const id of ['chat-form','message','hustle-view','wallet-view','owner-overview-nav','hustle-runtime-worker','hustle-runtime-scout','hustle-runtime-ai']) assert.equal(html.split('id="'+id+'"').length,2,id);
 assert.match(html,/id="owner-overview-nav"[^>]*hidden/);
 assert.match(css,/\[hidden\] \{display:none!important\}/);
 assert.match(html,/mobile\.css\?v=(?:18|19)\.\d+\.\d+/);
});
test('runtime indicators start unknown and do not confuse AI configuration with inference',()=>{
 assert.match(html,/id="hustle-runtime-ai" data-state="unknown">Neoverené/);
 assert.match(js,/renderHustleRuntime\(data\.runtime\)/);
 assert.match(js,/AI inferencia ani externé operácie tým nie sú potvrdené/);
 assert.match(html,/id="wstat-balance" class="tg-wallet-balance">—/);
});
