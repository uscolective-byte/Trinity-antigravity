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
