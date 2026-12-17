import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import portal from '../src/index.rebuild.js';
import {runInThisContext} from 'node:vm';
import {trinityVoiceClient} from '../src/trinity-voice.mjs';
const installTrinityVoice = runInThisContext(trinityVoiceClient + '\ninstallTrinityVoice;');

function mock({recognition = true, voices = [{lang:'sk-SK',localService:true},{lang:'en-GB',localService:true}]} = {}) {
  const elements = Object.fromEntries(['voice-language','voice-dictate','voice-play','voice-status'].map(id => [id, {
    value:'sk-SK', disabled:id === 'voice-play', textContent:'', events:{},
    addEventListener(name,fn){this.events[name]=fn;}, click(){this.events.click?.();},
  }]));
  const [language,mic,play,status] = Object.values(elements);
  const field = { value:'', focused:false, focus(){this.focused=true;} };
  const state = { attempts:[], spoken:[], cancellations:0, busy:false };
  const runtime = {
    SpeechRecognition:recognition ? class {
      constructor(){ state.attempts.push(this); }
      start(){this.started=true;}
      abort(){this.aborted=true;}
    } : undefined,
    SpeechSynthesisUtterance:class {constructor(text){this.text=text;}},
    speechSynthesis:{getVoices:()=>voices,speak(x){state.spoken.push(x);x.onstart?.();},cancel(){state.cancellations++;}},
    setTimeout,clearTimeout,
  };
  const document = { getElementById:id=>elements[id] };
  const hooks = installTrinityVoice({document,window:runtime,field,isBusy:()=>state.busy});
  return { language,mic,play,status,field,state,runtime,hooks };
}

test('Slovak and English dictate into draft, neither triggers a send', () => {
  const h=mock();
  h.mic.click();
  const sk=h.state.attempts[0];
  assert.equal(sk.lang,'sk-SK');
  sk.onresult({resultIndex:0,results:[[{transcript:'Ahoj Trinity'}]]});
  assert.equal(h.field.value,'Ahoj Trinity');
  assert.match(h.status.textContent,/Odoslať/);
  sk.onend();
  h.language.value='en-GB';h.language.events.change();
  h.mic.click();
  const en=h.state.attempts[1];
  assert.equal(en.lang,'en-GB');
  en.onresult({resultIndex:0,results:[[{transcript:'Good evening'}]]});
  assert.equal(h.field.value,'Ahoj Trinity Good evening');
  h.hooks.reset();
  en.onresult({resultIndex:0,results:[[{transcript:'Late event'}]]});
  assert.equal(h.field.value,'Ahoj Trinity Good evening');
  assert.equal(en.aborted,true);
});

test('English and Slovak voices read the exact last successful text, on click only', () => {
  const h=mock();
  h.hooks.setReply('Dobrý večer.');
  assert.equal(h.state.spoken.length,0);
  h.play.click();
  assert.equal(h.state.spoken[0].lang,'sk-SK');
  assert.equal(h.state.spoken[0].text,'Dobrý večer.');
  h.language.value='en-GB';h.language.events.change();
  h.hooks.setReply('Good evening.');
  h.play.click();
  assert.equal(h.state.spoken[1].lang,'en-GB');
  assert.equal(h.state.spoken[1].text,'Good evening.');
  h.hooks.reset();
  assert.equal(h.play.disabled,true);
  assert.equal(h.state.cancellations,2);
});
test('Missing recognition or Slovak synthesis leaves keyboard and text intact', () => {
  const h=mock({recognition:false,voices:[{lang:'en-GB'}]});
  assert.equal(h.mic.disabled,true);
  h.hooks.setReply('Ahoj.');
  h.play.click();
  assert.match(h.status.textContent,/Slovenský hlas nie je dostupný/);
  assert.equal(h.state.spoken.length,0);
});
test('Portal serves controls and executable client only on existing guarded paths',async () => {
  const env={REBUILD_MODE:'local-training'};
  const home=await portal.fetch(new Request('http://localhost/'),env);
  assert.equal(home.status,200);
  assert.match(await home.text(),/Hlas Trinity/);
  const js=await portal.fetch(new Request('http://localhost/assets/chat.js'),env);
  assert.equal(js.status,200);
  const code=await js.text();
  assert.doesNotThrow(()=>new vm.Script(code));
  assert.match(code,/voice\.setReply\(reply\.text\)/);
  assert.equal((await portal.fetch(new Request('https://auru.space/'),{REBUILD_MODE:'access-portal'})).status,403);
  const badOrigin=await portal.fetch(new Request('http://localhost/api/chat',{method:'POST',headers:{origin:'https://anderson.auru.dev','content-type':'application/json'},body:'{"message":"Hi"}'}),env);
  assert.equal(badOrigin.status,403);
});
