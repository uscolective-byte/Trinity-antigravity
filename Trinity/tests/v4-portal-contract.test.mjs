import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPortal, portalCss } from '../src/rebuild-portal-ui.mjs';
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const prod=renderPortal('', 'access-portal', [], esc);
const local=renderPortal('', 'local-training', [], esc);
const train=renderPortal('/trinity-rebuild', 'access-training', [], esc);
test('production V4 matches the five owner tabs exactly',()=>{
 const tabs=[...prod.matchAll(/data-workspace-tab="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(tabs,['chat','start','anderson','profile','settings']);
 const panels=[...prod.matchAll(/id="workspace-([^"]+)" role="tabpanel"/g)].map(m=>m[1]);assert.deepEqual([...panels].sort(),[...tabs].sort());
 for(const key of tabs)assert.match(prod,new RegExp('aria-controls="workspace-'+key+'"'));
 assert.match(portalCss,/grid-template-columns:repeat\(5,1fr\)/);
});
test('all V4 required modules represented without mock metrics',()=>{
 for(const l of ['Ask Trinity AI','Find a client','Build a website','Trinity Anderson','Agents','Inbox','Revenue','Tasks','Hustle','AI Studio','Domains','Wallet','Tetrakis','Trinity Worker','Self Evolve','Connectors','Voice &amp; Calls'])assert.ok(prod.includes(l),l);
 for(const l of ['No verified revenue feed','Read-only training','no live token connection','Classic owner session required'])assert.ok(prod.includes(l),l);
 assert.doesNotMatch(prod,/5 active|3 new|€0 today/);
});
test('production links target real existing routes and unsupported capabilities disclose limits',()=>{
 for(const u of ['/ops','/settings','/modules','/web-builder','/learn/hustle?proposal=custom','/modules#wallet','/voice','/classic/email-triage'])assert.ok(prod.includes('href="'+u+'"'),u);
 assert.doesNotMatch(prod,/href="\/(?:domains|wallet|tetrakis)"/);
 assert.ok(prod.includes('Domain catalogue and DNS management are not connected in this workspace'));
});
test('existing controls and all unique draft shortcuts preserved',()=>{
 for(const id of ['compose-status','message','result','check-pc','clear-chat','pc-summary','voice-language','voice-dictate','voice-play','voice-status','chat-privacy','nastroje'])assert.equal(prod.split('id="'+id+'"').length,2,id);
 const commands=[...prod.matchAll(/data-compose="([^"]+)"/g)].map(m=>m[1]);assert.equal(commands.length,new Set(commands).size);
 for(const role of ['neo','qa','architect','planner','backend'])assert.ok(commands.includes('/agent '+role+' '));
 assert.ok(prod.indexOf('id="chat"') < prod.indexOf('id="nastroje"'));
});
test('training layout remains separate and local cannot link owner routes',()=>{
 assert.deepEqual([...local.matchAll(/data-workspace-tab="([^"]+)"/g)].map(m=>m[1]),['start','chat','tools','profile']);
 assert.doesNotMatch(local,/href="\/(?:ops|settings|modules)"/);
 assert.doesNotMatch(local,/data:image\//);
 assert.match(train,/href="\/trinity-rebuild\/ops"/);
 assert.match(train,/src="\/trinity-rebuild\/assets\/chat.js"/);
});
test('english visible text and settings screen exist',()=>{
 assert.ok(prod.includes('Welcome, Basterix.'));
 assert.ok(prod.includes('Virtual AI personality'));
 assert.ok(prod.includes('Main navigation'));
 assert.ok(prod.includes('Settings'));
 assert.ok(prod.includes('Message Trinity…'));
 assert.ok(!prod.includes('Nastavenia'));
});
