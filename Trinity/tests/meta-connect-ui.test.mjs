import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const script=readFileSync(new URL('../public/meta-connect.js.txt',import.meta.url),'utf8');
for(const [status,expected] of [[401,/Prihlás/],[403,/zamietnutý/],[200,/Neplatná/],[0,/príliš dlho/]]){
 test('Meta connection UI status '+status,async()=>{
  const elements={};
  vm.runInNewContext(script,{URLSearchParams,AbortController,SyntaxError,TypeError,
    location:{pathname:'/connect/meta',search:''},document:{getElementById:key=>elements[key]={}},
    setTimeout:fn=>setTimeout(fn,1),clearTimeout,
    fetch:async(_,init)=>status?new Response('<html>',{status}):new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason)))});
  await new Promise(resolve=>setTimeout(resolve,25));
  assert.match(elements['meta-status'].textContent,expected);
 });
}
test('configured Meta enables sign-in after successful status',async()=>{
 const nodes={};
 vm.runInNewContext(script,{URLSearchParams,AbortController,location:{pathname:'/connect/meta',search:''},
   document:{getElementById:id=>nodes[id]={disabled:true}},setTimeout,clearTimeout,
   fetch:async()=>Response.json({status:'not_connected'})});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes['meta-start'].disabled,false);
 assert.equal(nodes['meta-verify'].disabled,true);
});
test('empty JSON cannot enable Meta authorization',async()=>{
 const nodes={};
 vm.runInNewContext(script,{URLSearchParams,AbortController,location:{pathname:'/connect/meta',search:''},
   document:{getElementById:id=>nodes[id]={disabled:true}},setTimeout,clearTimeout,
   fetch:async()=>Response.json({})});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes['meta-start'].disabled,true);
 assert.match(nodes['meta-status'].textContent,/Neznámy stav/);
});
