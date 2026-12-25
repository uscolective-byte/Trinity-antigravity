import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import portal from '../src/index.rebuild.js';
import { serveProductionWorkspace } from '../src/main-core-routing.mjs';
import { advisoryTeam } from '../src/advisory-team.mjs';
import { specialistOptions } from '../src/specialist-roles.mjs';

const origin='https://auru.space';
const email='owner@example.invalid';
const env={TRINITY_UNIFIED_CORE:'true',ACCESS_AUDIENCE:'fixture-aud',ACCESS_OWNER_EMAIL:email};
const ctx={access:{aud:'fixture-aud',getIdentity:async()=>({email})}};
const dispatch=(path,init)=>serveProductionWorkspace(new Request(origin+path,init),env,ctx,portal,advisoryTeam);
async function fixture(mode='access-portal', owner=false, dispatchWorker=dispatch) {
  let focused;
  function element(tag) {
    return {
      tag,value:'',events:{},children:[],dataset:{},attrs:{},hidden:false,childElementCount:0,
      set textContent(value) { this.text=value; this.children=[]; },
      get textContent() { return this.text??this.children.map(x=>x.textContent).join(''); },
      append(...children){this.children.push(...children)},
      replaceChildren(...children){this.children=children;this.text=undefined;},
      setAttribute(key,value){this.attrs[key]=value},
      addEventListener(name,fn){(this.events[name]??=[]).push(fn)},
      focus(){focused=this},
      setSelectionRange(start,end){this.selection=[start,end]},
      querySelector:()=>element('button'),
      fire(name,props={}){for(const fn of this.events[name]??[])fn({preventDefault(){},...props})},
    };
  }
  const elements=new Map();
  const el=key=>{if(!elements.has(key))elements.set(key,element(key));return elements.get(key)};
  const slash=element('button');slash.dataset.commandPrefix='/';
  const at=element('button');at.dataset.commandPrefix='@';
  el('#command-suggestions').dataset.commandMode=mode;
  el('#command-suggestions').dataset.commandOwner=String(owner);
  el('#command-suggestions').hidden=true;
  const document={
    documentElement:{lang:'en'},
    querySelector(selector){
      if(selector==='#local-profile'||selector.startsWith('#voice'))return null;
      return el(selector);
    },
    querySelectorAll(selector){return selector==='[data-command-prefix]'?(mode==='access-portal'?[slash,at]:[slash]):[]},
    createElement:element,
  };
  const asset=await dispatchWorker('/assets/chat.js');
  assert.equal(asset.status,200);
  const posts=[];
  const fetch=async(url,init)=>{
    posts.push(JSON.parse(init.body));
    return dispatchWorker(url.pathname,{...init,headers:{...init.headers,origin}});
  };
  vm.runInNewContext(await asset.text(),{document,fetch,location:new URL(origin+'/workspace'),URL,AbortController,setTimeout,clearTimeout});
  return {
    el,slash,at,posts,focused:()=>focused,
    input(text){el('#message').value=text;el('#message').fire('input')},
    choose(index){el('#command-list').children[index].fire('click')},
    options:()=>el('#command-list').children.map(x=>x.children[0].textContent),
  };
}
test('real workspace route has in-flow command controls; anonymous request still forbidden',async()=>{
  const html=await (await dispatch('/workspace')).text();
  assert.match(html,/data-command-prefix="\/" aria-label="Commands"/);
  assert.match(html,/data-command-prefix="@" aria-label="Advisory roles"/);
  assert.match(html,/data-command-mode="access-portal" hidden/);
  const css=await (await dispatch('/ops.css')).text();
  assert.match(css,/\.command-list\{[^}]*max-height:min\(230px,35vh\)/);
  assert.match(css,/\.command-trigger-bar \.btn\{min-width:44px;min-height:44px/);
  const rejected=await serveProductionWorkspace(new Request(origin+'/workspace'),env,{},portal,advisoryTeam);
  assert.equal(rejected.status,403);
});
test('loaded workspace script filters / commands, chooses by keyboard and submits only manually to real clock endpoint',async()=>{
  const ui=await fixture();
  ui.slash.fire('click');
  assert.equal(ui.el('#command-suggestions').hidden,false);
  assert.equal(ui.options().length,14);
  assert.equal(ui.slash.attrs['aria-expanded'],'true');
  ui.input('/ca');
  assert.deepEqual(ui.options(),['/cas']);
  ui.el('#message').fire('keydown',{key:'ArrowDown'});
  assert.equal(ui.focused(),ui.el('#command-list').children[0]);
  // Browser's native Enter activation of a type=button is represented by click.
  ui.focused().fire('click');
  assert.equal(ui.el('#message').value,'/cas');
  assert.equal(ui.el('#command-suggestions').hidden,true);
  assert.equal(ui.posts.length,0);
  ui.el('#chat').fire('submit');
  await new Promise(setImmediate);
  assert.deepEqual(ui.posts,[{message:'/cas'}]);
  assert.match(ui.el('#result').textContent,/hodín servera/);
});
test('@ suggestions expose verified advisory role IDs and translate into existing command without submitting',async()=>{
  const ui=await fixture();
  ui.at.fire('click');
  assert.deepEqual(ui.options(),['@neo','@planner','@backend','@qa','@architect','@anderson',...specialistOptions.filter(x=>x[0]!=='@anderson').map(x=>x[0])]);
  const list=await (await dispatch('/api/workspace/chat',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({message:'/tim'})})).json();
  for(const id of ui.options()) assert.match(list.text,new RegExp('(?:^|\\n)'+id.slice(1)+' — '));
  ui.input('@and');
  ui.choose(0);
  assert.equal(ui.el('#message').value,'/agent anderson ');
  assert.equal(ui.posts.length,0);
  assert.equal(ui.focused(),ui.el('#message'));
});
test('unknown prefix, email and ordinary draft are safe; escape and clear close the menu',async()=>{
  const ui=await fixture();
  ui.input('Please check user@example.invalid and https://auru.dev');
  assert.equal(ui.el('#command-suggestions').hidden,true);
  ui.slash.fire('click');
  assert.match(ui.el('#message').value,/Please check/);
  ui.input('/unknown');
  assert.equal(ui.options().length,0);
  ui.input('@qa');
  ui.el('#message').fire('keydown',{key:'ArrowDown'});
  ui.focused().fire('keydown',{key:'Escape'});
  assert.equal(ui.el('#command-suggestions').hidden,true);
  assert.equal(ui.focused(),ui.el('#message'));
  ui.input('/');
  ui.el('#clear-chat').fire('click');
  assert.equal(ui.el('#command-suggestions').hidden,true);
  assert.equal(ui.el('#message').value,'');
  assert.equal(ui.posts.length,0);
});
test('training does not suggest portal-only operations or advisory roles',async()=>{
  const ui=await fixture('local-training');
  ui.input('/');
  assert.equal(ui.options().length,11);
  assert.ok(!ui.options().includes('/open'));
  ui.input('@');
  assert.equal(ui.options().length,0);
  const res=await portal.fetch(new Request('http://localhost/'),{REBUILD_MODE:'local-training'});
  assert.doesNotMatch(await res.text(),/data-command-prefix="@"/);
});

test('coding command is discoverable only for verified-owner UI marker',async()=>{
 const owner=await fixture('access-portal',true); owner.input('/cod'); assert.deepEqual(owner.options(),['/coding']); owner.choose(0); assert.equal(owner.el('#message').value,'/coding '); assert.equal(owner.posts.length,0);
 const nonOwner=await fixture(); nonOwner.input('/cod'); assert.equal(nonOwner.options().length,0);
});

test('keepNames production-style bundled Worker serves executable chat asset and functional command picker',async()=>{
  // The actual portal Worker is compiled, not merely imported from source. Wrangler
  // enables keepNames; serializing a function transformed by esbuild previously
  // embedded a reference to its private __name helper in the browser asset.
  const bundle=await build({entryPoints:[fileURLToPath(new URL('../src/index.rebuild.js',import.meta.url))],
    bundle:true,format:'esm',platform:'neutral',keepNames:true,write:false});
  const dir=await mkdtemp(join(tmpdir(),'trinity-chat-bundle-'));
  try {
    const path=join(dir,'portal.mjs');
    await writeFile(path,bundle.outputFiles[0].contents);
    const compiled=(await import(pathToFileURL(path).href)).default;
    const dispatchCompiled=(path,init)=>serveProductionWorkspace(new Request(origin+path,init),env,ctx,compiled,advisoryTeam);
    const ui=await fixture('access-portal',true,dispatchCompiled);
    ui.slash.fire('click');
    assert.ok(ui.options().includes('/coding'));
    ui.input('/ca');
    assert.deepEqual(ui.options(),['/cas']);
    ui.choose(0);
    assert.equal(ui.posts.length,0);
    ui.el('#chat').fire('submit');
    await new Promise(setImmediate);
    assert.match(ui.el('#result').textContent,/hodín servera/);
    ui.at.fire('click');
    assert.ok(ui.options().includes('@anderson'));
    ui.input('@and');
    ui.choose(0);
    assert.equal(ui.el('#message').value,'/agent anderson ');
    assert.equal(ui.posts.length,1);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
