import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderPortal,portalCss} from '../src/rebuild-portal-ui.mjs';
import portal from '../src/index.rebuild.js';
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
test('Signal Room keeps one instance of each wired control and the real owner pages', () => {
  const page=renderPortal('', 'access-portal', [], esc);
  for (const id of ['compose-status','message','result','check-pc','clear-chat','pc-summary','voice-language','voice-dictate','voice-play','voice-status','chat-privacy','nastroje']) {
    assert.equal(page.split('id="'+id+'"').length,2,id);
  }
  for(const path of ['/ops','/modules','/settings','/bridge-status','/handbook','/web-builder'])assert.match(page,new RegExp('href="'+path+'"'));
  assert.match(page, /data-compose="\/over-nastroje"/);
  assert.match(page, /data-compose="\/architektura legacy"/);
  const commands = Array.from(page.matchAll(/data-compose="([^"]+)"/g), match => match[1]);
  assert.equal(commands.length, new Set(commands).size);
  assert.ok(page.indexOf('id="chat"') < page.indexOf('id="nastroje"'));
  assert.doesNotMatch(page,/href="https:\/\/anderson\./);
  assert.match(page, /Underground Street Collective \/ 01/);
  assert.match(page, /<svg class="mural-tag"[^>]+aria-hidden="true"/);
  assert.match(portalCss,/\.switch-pair\{display:grid;gap:0;min-width:0/);
});
test('Training keeps prefix and local mode never links to owner-only actions',()=>{
  const training=renderPortal('/trinity-rebuild','access-training',[],esc);
  assert.match(training,/href="\/trinity-rebuild\/ops"/);
  assert.match(training,/src="\/trinity-rebuild\/assets\/chat.js"/);
  const local=renderPortal('','local-training',[{id:'truth',title:'<Pravda>'}],esc);
  assert.match(local,/&lt;Pravda&gt;/);
  assert.doesNotMatch(local,/href="\/(?:ops|settings|modules)"/);
});
test('Shortcuts fill a draft only; protected portal still rejects anonymous access',async()=>{
  const x = await portal.fetch(new Request('http://localhost/assets/chat.js'),{REBUILD_MODE:'local-training'});
  const js=await x.text();
  assert.match(js,/if \(field\.value\.trim\(\)\) \{[\s\S]*?Rozpísané zadanie zostalo nezmenené[\s\S]*?return;/);
  assert.match(js,/field\.value = button\.dataset\.compose/);
  const clause=js.slice(js.indexOf("querySelectorAll('[data-compose]')"),js.indexOf("form.addEventListener('submit'"));
  assert.doesNotMatch(clause,/sendMessage|requestSubmit|fetch/);
  assert.equal((await portal.fetch(new Request('https://auru.space/'),{REBUILD_MODE:'access-portal'})).status,403);
});
test('Legacy knowledge endpoint returns source-backed capabilities without calling inference', async()=>{
  const send = message => portal.fetch(new Request('http://localhost/api/knowledge/legacy', {
    method:'POST', headers:{origin:'http://localhost','content-type':'application/json'}, body:JSON.stringify({message}),
  }), {REBUILD_MODE:'local-training',AI:{run:()=>assert.fail('Knowledge lookup must not call a model')}});
  const response=await send('/architektura legacy');
  assert.equal(response.status,200);
  const x=await response.json();
  assert.equal(x.status,'handbook-text');
  assert.equal(x.source.revision,'trinity-handbook-7');
  assert.match(x.text,/Hustle/);
  assert.match(x.text,/Ghost/);
  assert.match(x.text,/PC Bridge/);
  assert.match(x.text,/nie je prenos správ/);
  assert.deepEqual(x.actionReceipts,[]);
  assert.equal((await send('/cas')).status,400);
});
test('First-screen launchers link to real tools and never describe local encryption as chat',async()=>{
  const page=renderPortal('', 'access-portal', [], esc);
  assert.match(page, /aria-label="Tool shortcuts"/);
  assert.match(page, /href="\/learn\/hustle\?proposal=custom"[^>]*>Hustle/);
  assert.match(page, /href="\/private-note\/"[^>]*>Private note/);
  assert.match(page, /href="\/web-builder"[^>]*>Web Builder/);
  assert.match(page, /not chat/);
  for (const path of ['/private-note/','/web-builder','/learn/hustle?proposal=custom']) {
    assert.equal((await portal.fetch(new Request('https://auru.space'+path),{REBUILD_MODE:'access-portal'})).status,403);
  }
  for (const path of ['/private-note/','/web-builder']) {
    assert.equal((await portal.fetch(new Request('http://localhost'+path),{REBUILD_MODE:'local-training'})).status,200);
  }
});
test('Public web lookup from chat uses only a fixed GitHub origin and returns a sourced result',async()=>{
  const send = (message, origin='http://localhost') => portal.fetch(new Request('http://localhost/api/web/repo', {
    method:'POST', headers:{origin,'content-type':'application/json'}, body:JSON.stringify({message}),
  }), {REBUILD_MODE:'local-training',AI:{run:()=>assert.fail('Explicit lookup must not call a model')}});
  const real=globalThis.fetch;
  let calls=0;
  try {
    globalThis.fetch=async (url, opts)=>{
      calls++;
      assert.equal(url,'https://api.github.com/repos/cloudflare/workers-sdk');
      assert.equal(opts.redirect,'manual');
      assert.equal(opts.method,'GET');
      assert(!('authorization' in opts.headers));
      return Response.json({private:false,full_name:'cloudflare/workers-sdk',stargazers_count:42,default_branch:'main'});
    };
    assert.equal((await send('/repo cloudflare/workers-sdk','https://outside.test')).status,403);
    const reject=await (await send('/repo https://evil.test/repo')).json();
    assert.match(reject.text,/Použi/);
    assert.equal(calls,0);
    const result=await (await send('/repo cloudflare/workers-sdk')).json();
    assert.match(result.text,/vetva: main.*hviezdičky: 42/);
    assert.equal(result.source.url,'https://github.com/cloudflare/workers-sdk');
    assert.deepEqual(result.actionReceipts,[]);
    assert.equal(calls,1);
  } finally { globalThis.fetch=real; }
  assert.equal((await portal.fetch(new Request('https://auru.space/api/web/repo',{method:'POST'}),{REBUILD_MODE:'access-portal'})).status,403);
});
test('Public documentation reader is source-bound, read-only and does not send anything to a model',async()=>{
  const {parsePublicPage,readPublicPage}=await import('../src/rebuild-public-reader.mjs');
  for(const candidate of [
    'http://developers.cloudflare.com/workers/', 'https://developers.cloudflare.com.evil.test/workers/',
    'https://127.0.0.1/workers/', 'https://www.o2.sk/oauth/', 'https://www.o2.sk/podpora/?secret=x',
    'https://x@www.o2.sk/podpora/', 'https://www.o2.sk/podpora/../admin/',
    'https://www.o2.sk:8443/podpora/', 'https://www.o2.sk/podpora/%2e%2e/',
  ]) assert.equal(parsePublicPage(candidate),null,candidate);
  const target='https://developers.cloudflare.com/workers/';
  const response=(html)=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}});
  const fixture='<title>Workers &amp; Tools</title><script>hidden</script><main><h1>Workers platform</h1><p>Document content from the provider.</p></main>';
  const checked=await readPublicPage(target,async (url, opts)=>{
    assert.equal(url,target);assert.equal(opts.method,'GET');assert.equal(opts.redirect,'manual');
    assert(!('authorization' in opts.headers));assert(!('cookie' in opts.headers));
    return response(fixture);
  });
  assert.equal(checked.source,target);
  assert.equal(checked.title,'Workers & Tools');
  assert.match(checked.lines.join(' '),/Document content/);
  assert.doesNotMatch(checked.lines.join(' '),/hidden/);
  assert.equal((await readPublicPage(target,async()=>Response.redirect('https://outside.test/'))).reason,'redirect');
  const real=globalThis.fetch;
  try {
    globalThis.fetch=async()=>response(fixture);
    const request=new Request('http://localhost/api/web/page',{
      method:'POST',headers:{origin:'http://localhost','content-type':'application/json'},
      body:JSON.stringify({message:'/precitaj '+target}),
    });
    const data=await (await portal.fetch(request,{REBUILD_MODE:'local-training',AI:{run:()=>assert.fail('Public text must not reach AI')}})).json();
    assert.equal(data.source.url,target);assert.match(data.text,/nie celý obsah/);assert.deepEqual(data.actionReceipts,[]);
  } finally {globalThis.fetch=real;}
  assert.equal((await portal.fetch(new Request('https://auru.space/api/web/page',{method:'POST'}),{REBUILD_MODE:'access-portal'})).status,403);
});
test('Natural web intent is explicit, single-target and cannot cross into another action',async()=>{
  const {resolveWebIntent}=await import('../src/rebuild-web-intent.mjs');
  const target='https://developers.cloudflare.com/workers/';
  assert.deepEqual(resolveWebIntent('Prečítaj túto stránku '+target),{kind:'page',argument:target});
  assert.deepEqual(resolveWebIntent('Pozri verejný GitHub cloudflare/workers-sdk'),{kind:'repo',argument:'cloudflare/workers-sdk'});
  for(const prompt of [
    'Nečítaj stránku '+target, 'Vieš čítať '+target+'?', 'Odosli formulár '+target,
    'Keby som napísal „prečítaj '+target+'“?', 'Prečítaj '+target+' '+target,
    'Prečítaj '+target+' a potom sa prihlás', 'Pozri GitHub cloudflare/workers-sdk\na stiahni kód',
  ]) assert.equal(resolveWebIntent(prompt),null,prompt);
  const old=globalThis.fetch;
  try {
    let calls=0;
    globalThis.fetch=async (url)=>{
      calls++;assert.equal(url,target);
      return new Response('<title>Workers</title><p>Public documentation preview.</p>',{headers:{'content-type':'text/html'}});
    };
    const send=(path,message)=>portal.fetch(new Request('http://localhost'+path,{
      method:'POST',headers:{origin:'http://localhost','content-type':'application/json'},body:JSON.stringify({message}),
    }),{REBUILD_MODE:'local-training'});
    const wrong=await (await send('/api/web/repo','Prečítaj '+target)).json();
    assert.equal(wrong.source,undefined);assert.equal(calls,0);
    const ok=await (await send('/api/web/page','Prečítaj túto stránku '+target)).json();
    assert.equal(ok.source.url,target);assert.equal(calls,1);
  } finally {globalThis.fetch=old;}
});
test('Phone UI keeps the number local and prepares only an explicit safe dial link',async()=>{
  const {runInNewContext}=await import('node:vm');
  const req=path=>portal.fetch(new Request('http://localhost'+path),{REBUILD_MODE:'local-training'});
  const html=await (await req('/phone')).text();
  assert.match(html,/O2\/eSIM: nepripojené/);assert.doesNotMatch(html,/<form\b/);
  const callbacks={};
  const input={value:'',addEventListener:(name,fn)=>{callbacks[name]=fn;}};
  const dial={hidden:false,href:'',removeAttribute(name){delete this[name];}};
  const status={textContent:''};
  const window={addEventListener:(name,fn)=>{callbacks[name]=fn;}};
  const lookup={'phone-target':input,'phone-dial':dial,'phone-feedback':status};
  runInNewContext(await (await req('/assets/phone.js')).text(),{document:{getElementById:k=>lookup[k]},window,
    fetch:()=>assert.fail('Number may not be sent over the network')});
  assert.equal(dial.hidden,true);
  for(const sample of ['112','*123#','+421900000000;ext=2','javascript:alert(1)','+00000000']) {
    input.value=sample;callbacks.input();
    assert.equal(dial.href,undefined);assert.equal(dial.hidden,true);
  }
  input.value='+421 900 000 000';callbacks.input();
  assert.equal(dial.href,'tel:+421900000000');assert.equal(dial.hidden,false);
  callbacks.pagehide();assert.equal(input.value,'');assert.equal(dial.href,undefined);
  assert.equal((await portal.fetch(new Request('https://auru.space/phone'),{REBUILD_MODE:'access-portal'})).status,403);
});
test('Voice-only server path rejects cross-origin calls and cannot run other tools',async()=>{
  let modelCalls=0, bridgeCalls=0;
  const env={REBUILD_MODE:'local-training',CHAT_MODEL:'@cf/test/speech-reply',AI:{run:async()=>{modelCalls++;return {response:'Ahoj, počujem ťa.'};}},PC_BRIDGE_V3_SUMMARY:{readStatus:async()=>{bridgeCalls++;return {};}}};
  const req=(message,origin='http://localhost')=>new Request('http://localhost/api/voice/chat',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message}),
  });
  assert.equal((await portal.fetch(req('Ahoj','https://outside.test'),env)).status,403);
  const data=await (await portal.fetch(req('/pc'),env)).json();
  assert.equal(data.status,'generated-text');assert.match(data.text,/počujem/);assert.equal(modelCalls,1);assert.equal(bridgeCalls,0);
  assert.equal((await portal.fetch(req('A'.repeat(1001)),env)).status,400);
  assert.equal((await portal.fetch(new Request('https://auru.space/voice'),{REBUILD_MODE:'access-portal'})).status,403);
});
test('Reviewed archive reads one fixed R2 object, rejects changes and never uses an inference model',async()=>{
  const text="{\"schema\":\"trinity-reviewed-archive-v1\",\"revision\":\"legacy-v030-overview-r1\",\"title\":\"Pôvodná Trinity v0.3.0\",\"source\":\"Cloudflare R2, README archívu v0.3.0-complete-deploy\",\"sections\":[\"Archív opisuje Trinity ako platformu na koordináciu AI agentov.\",\"README uvádza Workers AI na modely, D1 na dáta a samostatné Durable Objects pre hlavného agenta, chat a Guardian.\",\"Záznam je historický prehľad. Nepotvrdzuje, že dnes fungujú pôvodné väzby, ani neobsahuje staré správy, kľúče alebo konfiguračné hodnoty.\"]}";
  const blob=new Blob([text]);
  const {readReviewedArchive}=await import('../src/rebuild-archive.mjs');
  const get=async key=>{
    assert.equal(key,'reviewed/legacy-v030-overview-r1.json');
    return blob;
  };
  assert.equal((await readReviewedArchive({get})).state,'verified');
  assert.equal((await readReviewedArchive({get:async()=>new Blob([text.replace('D1','KV')])})).state,'unverified');
  assert.equal((await readReviewedArchive()).state,'not-configured');
  const send=(message,url='http://localhost')=> portal.fetch(new Request(url+'/api/knowledge/archive',{
    method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify({message}),
  }), {REBUILD_MODE:url.includes('localhost')?'local-training':'access-portal',REVIEWED_KNOWLEDGE:{get},
    AI:{run:()=>assert.fail('Archive must not call a model')}});
  const data=await (await send('/archiv trinity')).json();
  assert.equal(data.source.state,'verified');assert.match(data.text,/Pôvodná Trinity v0.3.0/);assert.deepEqual(data.actionReceipts,[]);
  assert.equal((await send('/archiv credentials')).status,400);
  assert.equal((await send('/archiv trinity','https://auru.space')).status,403);
});

test('workspace chat timeout uses AbortController rather than the newer AbortSignal.timeout API',async()=>{
  const response=await portal.fetch(new Request('http://localhost/assets/chat.js'),{REBUILD_MODE:'local-training'});
  const js=await response.text();
  assert.match(js,/new AbortController\(\)/);
  assert.match(js,/signal: controller\.signal/);
  assert.match(js,/clearTimeout\(timeout\)/);
  assert.doesNotMatch(js,/AbortSignal\.timeout/);
});

test('Matrix dashboard is scoped to the verified portal, with drafts and an AI-labelled portrait',async()=>{
  const page=await portal.fetch(new Request('https://auru.space/'),{
    REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'test',ACCESS_OWNER_EMAIL:'owner@example.test'
  },{access:{aud:'test',getIdentity:async()=>({email:'owner@example.test'})}});
  assert.equal(page.status,200);
  assert.match(page.headers.get('content-security-policy'),/img-src data:/);
  const markup=await page.text();
  assert.match(markup,/Virtual AI personality/);
  assert.match(markup,/<html lang="en">/);
  for (const label of ["Ask Trinity AI","Find a client","Build a website","Hustle","AI Studio","Domains","Wallet","Tetrakis","Connectors","Voice &amp; Calls","Self Evolve","Trinity Worker"]) assert.ok(markup.includes(label), label);
  assert.match(markup,/data:image\/webp;base64,/);
  for (const role of ['neo','qa','architect','planner','backend']) assert.ok(markup.includes('data-compose="/agent '+role+' "'));
  for (const tab of ['chat','start','anderson','profile','settings']) {
    assert.equal(markup.split('id="workspace-'+tab+'"').length,2);
  }
  assert.ok(!renderPortal('', 'local-training', [], esc).includes('data:image/'));
});
