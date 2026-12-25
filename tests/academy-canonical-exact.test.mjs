import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../packages/trinity-v2/src/workers/core-v2-candidate.mjs';
import {calculationReply,clockReply,toolReply} from '../Trinity/src/rebuild-tools.mjs';
import {codingDraftEnabled,chatBounds} from '../packages/trinity-v2/src/lib/chat-bounds.mjs';
import { commandPickerClient } from '../Trinity/src/rebuild-command-picker.mjs';
import { specialistOptions } from '../Trinity/src/specialist-roles.mjs';
import { TOOL_CATALOG } from '../packages/trinity-v2/src/lib/tool-catalog.mjs';
const request = async (data,env={}) => {
  const res=await core.fetch(new Request('https://core.internal/internal/core-v2/request',
    {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),env);
  return {status:res.status,result:await res.json()};
};
test('real canonical-derived core Worker health/capability route returns no execution', async()=>{
 const h=await core.fetch(new Request('https://core.internal/internal/core-v2/health'),{});
 assert.equal(h.status,200);assert.deepEqual(await h.json(),{component:'trinity-core-v2',inferenceVerified:false,executionAvailable:false});
 const result=await request({kind:'capabilities'});assert.equal(result.status,200);assert.equal(result.result.executionAvailable,false);assert.deepEqual(result.result.actionReceipts,[]);
});
test('owner coding draft actual core route cannot run without configured AI',async()=>{
 const env={REBUILD_MODE:'access-portal',VERIFIED_FOUNDING_OWNER:true,CODING_DRAFT_MODE:true};
 assert.equal(codingDraftEnabled(env),true);assert.equal(codingDraftEnabled({...env,VERIFIED_FOUNDING_OWNER:false}),false);assert.equal(chatBounds(true).maxTokens,2048);
 const r=await request({kind:'chat',message:'Write a Python program for 3+4=7'},env);
 assert.deepEqual(r,{status:503,result:{status:'chat-unavailable',reason:'inference-unavailable',actionReceipts:[]}});
});
test('actual deterministic calculator and clock implementation',()=>{
 const calc=calculationReply('/vypocitaj 3 + 4');assert.equal(calc.source.state,'calculated');assert.match(calc.text,/: 7$/);assert.deepEqual(calc.actionReceipts,[]);
 assert.equal(calculationReply('/vypocitaj 3/0').source.state,'undefined');
 const start=Date.now();const clock=clockReply('/cas');assert.equal(clock.source.kind,'server-clock');assert.ok(Date.parse(clock.source.observedAt)>=start);assert.ok(Date.parse(clock.source.observedAt)<=Date.now()+1000);
});
test('actual catalog and script paths never claim execution',()=>{
 assert.match(toolReply('/katalog pc.fs_read'),/dostupnosť neoverená, bez spustenia/);
 assert.match(toolReply('/katalog pc.fs_read'),/pc:fs:read/);
 assert.match(toolReply('/skripty'),/bez spustenia/);
});
class El {
 constructor(tag='x'){this.tag=tag;this.children=[];this.handlers={};this.attrs={};this.value='';this.textContent='';this.dataset={};this.hidden=true;this.focused=false;}
 append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 click(){this.emit('click');}
 emit(type,props={}){const event={...props,preventDefault(){this.defaultPrevented=true;}};for(const f of this.handlers[type]??[])f(event);return event;}
 setAttribute(k,v){this.attrs[k]=v;}
 focus(){this.focused=true;}
 setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;}
}
function ui(mode='access-portal',owner=true){
 const field=new El('textarea'),panel=new El('section'),list=new El('div'),status=new El('p'),bar=new El('div'),slash=new El('button'),at=new El('button');
 slash.dataset.commandPrefix='/'; at.dataset.commandPrefix='@';bar.append(slash);if(mode==='access-portal')bar.append(at);
 panel.dataset.commandMode=mode;panel.dataset.commandOwner=String(owner);
 let busy=false;
 const document={querySelector:s=>({'#command-suggestions':panel,'#command-list':list,'#command-status':status}[s]),querySelectorAll:s=>s==='[data-command-prefix]'?bar.children.filter(x=>x.dataset.commandPrefix):[],createElement:tag=>new El(tag)};
 const install=Function(commandPickerClient+'; return installCommandPicker;')();
 install({document,field,uiCopy:(sk,en)=>en,isBusy:()=>busy,specialistOptions});
 const type=v=>{field.value=v;field.setSelectionRange(v.length,v.length);field.emit('input');};
 return {field,list,panel,status,bar,at,slash,type,setBusy:v=>busy=v,labels:()=>list.children.map(b=>b.children[0].textContent)};
}
test('real registry slash catalog autocomplete inserts existing read-only /katalog command, no execution',()=>{
 const s=ui();s.type('/katalog pc.fs');assert.deepEqual(s.labels(),['/katalog pc.fs_read']);assert.equal(s.field.emit('keydown',{key:'Enter'}).defaultPrevented,true);assert.equal(s.field.value,'/katalog pc.fs_read');assert.match(s.status.textContent,/not sent/);
 const expected=TOOL_CATALOG.filter(t=>!t.mutating&&!t.requiresApproval).map(t=>'/katalog '+t.id);
 s.type('/katalog ');assert.deepEqual(s.labels(),expected);assert.ok(!s.labels().includes('/katalog pc.shell_exec'));
 assert.match(toolReply(s.field.value+'pc.fs_read'),/bez spustenia/);
});
test('at autocomplete uses advisory specialist registry and inserts without dispatch',()=>{
 const s=ui();s.type('@ke');assert.deepEqual(s.labels(),['@keymaker']);s.list.children[0].click();assert.equal(s.field.value,'/agent keymaker ');assert.match(s.status.textContent,/not sent/);
});
test('owner coding visible and draft-only; nonowner/local cannot see shortcut',()=>{
 const s=ui();assert.equal(s.bar.children.length,3);assert.equal(s.bar.children[2].textContent,'Coding – draft');
 s.bar.children[2].click();assert.equal(s.field.value,'/coding ');assert.match(s.status.textContent,/not sent/);
 s.type('unfinished draft');s.bar.children[2].click();assert.equal(s.field.value,'unfinished draft');
 for(const [mode,owner] of [['access-portal',false],['local-training',true]]){
  const u=ui(mode,owner);u.type('/cod');assert.equal(u.labels().length,0);assert.ok(!u.bar.children.some(x=>x.textContent.includes('Coding')));
 }
});
test('busy, arbitrary in-sentence mentions and URLs cannot trigger options',()=>{
 const s=ui();s.type('https://example.com/@neo');assert.equal(s.panel.hidden,true);s.type('please @neo');assert.equal(s.panel.hidden,true);s.setBusy(true);s.type('/coding');assert.equal(s.panel.hidden,true);
});
