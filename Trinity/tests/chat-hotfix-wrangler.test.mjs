import { generateKeyPairSync, sign } from 'node:crypto';
import { Miniflare,convertV4MiniflareOptions } from 'miniflare';
import { loadTrinityWorkerModules } from './helpers/worker-dist.mjs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const {privateKey, publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const email='owner@example.invalid';
const issuer='https://owner-team.cloudflareaccess.com';
const audience='fixture-aud';
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
const claims={iss:issuer,aud:audience,email,exp:Math.floor(Date.now()/1000)+600};
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const data=b64({alg:'RS256',kid:'fixture'})+'.'+b64(claims);
const token=data+'.'+sign('sha256',Buffer.from(data),privateKey).toString('base64url');
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{
  name:'trinity',modules:loadTrinityWorkerModules(),
  compatibilityDate:'2026-10-11',compatibilityFlags:['nodejs_compat'],
  bindings:{TRINITY_UNIFIED_CORE:'true',ACCESS_OWNER_EMAIL:email,ACCESS_AUDIENCE:audience,ACCESS_ISSUER:issuer},
  outboundService:async request=>{
    assert.equal(request.url,issuer+'/cdn-cgi/access/certs');
    return Response.json({keys:[jwk]});
  }
}]}));
const headers={'cf-access-jwt-assertion':token};
try {
  const page=await mf.dispatchFetch('https://auru.space/workspace',{headers});
  assert.equal(page.status,200);assert.match(await page.text(),/data-command-prefix="@"/);
  const asset=await mf.dispatchFetch('https://auru.space/assets/chat.js',{headers});
  assert.equal(asset.status,200);
  const script=await asset.text();
  let focused;
  function element(tag) { return { tag,value:'',events:{},children:[],dataset:{},attrs:{},hidden:false,childElementCount:0,
    set textContent(value){this.text=value;this.children=[]}, get textContent(){return this.text??this.children.map(x=>x.textContent).join('')},
    append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children;this.text=undefined},
    setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){(this.events[k]??=[]).push(fn)},
    focus(){focused=this},setSelectionRange(){},querySelector:()=>element('button'),
    fire(k,props={}){for(const fn of this.events[k]??[])fn({preventDefault(){},...props})}
  }; }
  const elements=new Map();const el=k=>{if(!elements.has(k))elements.set(k,element(k));return elements.get(k)};
  const slash=element('button');slash.dataset.commandPrefix='/'; const at=element('button');at.dataset.commandPrefix='@';
  el('#command-suggestions').dataset.commandMode='access-portal';el('#command-suggestions').dataset.commandOwner='true';el('#command-suggestions').hidden=true;
  const document={documentElement:{lang:'en'},querySelector:k=>k==='#local-profile'||k.startsWith('#voice')?null:el(k),querySelectorAll:k=>k==='[data-command-prefix]'?[slash,at]:[],createElement:element};
  const posts=[];
  const fetch=async(url,init)=>{ posts.push(JSON.parse(init.body)); return mf.dispatchFetch(url.href,{method:init.method,headers:{...init.headers,...headers,origin:'https://auru.space'},body:init.body}); };
  vm.runInNewContext(script,{document,fetch,location:new URL('https://auru.space/workspace'),URL,AbortController,setTimeout,clearTimeout});
  slash.fire('click');assert.ok(el('#command-list').children.some(x=>x.children[0].textContent==='/cas'));assert.equal(el('#command-suggestions').hidden,false);
  el('#message').value='/ca';el('#message').fire('input');assert.equal(el('#command-list').children.length,1);el('#command-list').children[0].fire('click');
  assert.equal(el('#message').value,'/cas');assert.equal(posts.length,0);
  el('#chat').fire('submit');
  for(let i=0;i<100&&!el('#result').textContent.includes('hodín servera');i++) await new Promise(resolve=>setTimeout(resolve,10));
  assert.match(el('#result').textContent,/hodín servera/);
  at.fire('click');const menu=el('#command-list').children.map(x=>x.children[0].textContent);assert.equal(menu.length,20);assert.equal(new Set(menu).size,20);assert.ok(menu.includes('@oracle')&&menu.includes('@morpheus'));assert.equal(menu.includes('@basterix'),false);assert.equal(menu.filter(x=>x==='@anderson').length,1);el('#message').value='@and';el('#message').fire('input');el('#command-list').children[0].fire('click');assert.equal(el('#message').value,'/agent anderson ');assert.equal(posts.length,1);
  console.log('Actual Wrangler bundled main Worker + signed fixture Access, /workspace 200, /assets/chat.js 200, menu / and @ handlers execute, /cas POST returns server clock, advisory role insertion no POST.');
} finally { await mf.dispose(); }
