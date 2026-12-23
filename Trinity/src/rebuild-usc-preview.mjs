// Fixed first pilot. No order, checkout, contact collection, real stock or arbitrary HTML.
const path = '/trinity-rebuild/sites/preview/usc';
const origin = 'https://auru.dev';
const key = 'generated-preview/v1/usc.json';
const template = 'usc-concept-v1';
const headers = {'cache-control':'private, no-store','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff'};
const denied = status => new Response(null,{status,headers});
const sku = new Set(['hoodie','cargo','tee','set']);
export const nextCart = (cart,id,delta) => {
  if (!sku.has(id)||![1,-1].includes(delta)) return cart;
  const n = Math.max(0,Math.min(9,(cart[id]||0)+delta)); const next={...cart};
  if(n) next[id]=n; else delete next[id]; return next;
};
const count = cart => Object.values(cart).reduce((a,b)=>a+b,0);
const script = `const nextCart=${nextCart.toString()}; const sku=new Set(['hoodie','cargo','tee','set']); const count=${count.toString()}; let cart={};
const status=document.getElementById('cart-status'); const list=document.getElementById('cart-items');
const labels={hoodie:'SIGNATURE HOODIE',cargo:'UTILITY CARGO',tee:'OVERSIZED TEE',set:'STREET SET'};
function render(){status.textContent=count(cart)+' položiek v skúšobnom košíku';list.replaceChildren();for(const [id,n] of Object.entries(cart)){const li=document.createElement('li');li.textContent=labels[id]+' × '+n+' ';const b=document.createElement('button');b.type='button';b.textContent='−';b.setAttribute('aria-label','Odobrať '+labels[id]);b.addEventListener('click',()=>{cart=nextCart(cart,id,-1);render()});li.append(b);list.append(li)}if(!count(cart)){const li=document.createElement('li');li.textContent='Košík je prázdny.';list.append(li)}}
document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>{cart=nextCart(cart,b.dataset.add,1);render()}));document.getElementById('clear-cart').addEventListener('click',()=>{cart={};render()});render();`;
const css = `*{box-sizing:border-box}html{scroll-behavior:smooth;color-scheme:dark}body{margin:0;background:#10110f;color:#f2f1e8;font:16px/1.5 system-ui,sans-serif}a{color:inherit}header{position:sticky;top:0;z-index:2;background:#10110ff4;border-bottom:1px solid #444740;display:flex;justify-content:space-between;align-items:center;padding:1rem clamp(1rem,5vw,4rem);gap:1rem;flex-wrap:wrap}.wordmark{font-weight:950;font-size:1.55rem;letter-spacing:-.08em;color:#d9ff55}nav{display:flex;gap:1rem;flex-wrap:wrap;font-size:.86rem}nav a{text-decoration:none}a:focus-visible,button:focus-visible{outline:2px solid #d9ff55;outline-offset:3px}main{max-width:1180px;padding:0 1.25rem;margin:auto}.hero{padding:clamp(4rem,10vw,8rem) 0;border-bottom:1px solid #444740;background:linear-gradient(120deg,#10110f,#242a18)}.tag{font-size:.77rem;letter-spacing:.14em;text-transform:uppercase;color:#d9ff55;font-weight:700}.hero h1{font-size:clamp(3.2rem,10vw,7.8rem);line-height:.83;letter-spacing:-.09em;margin:1.4rem 0}.hero p{max-width:38rem;color:#c5c6b8}.preview{border:1px solid #777e55;padding:.7rem 1rem;margin:1rem 0;background:#242a18}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:1rem}.section{scroll-margin-top:8rem;margin:3.5rem 0}h2{font-size:clamp(2rem,5vw,3.8rem);letter-spacing:-.07em;margin:.2rem 0 1rem}.card{background:#1b1d18;border:1px solid #444740;padding:1.2rem;display:flex;flex-direction:column;min-height:180px}.card h3{margin:.5rem 0}.card p{color:#c5c6b8}.visual{height:150px;display:grid;place-items:center;background:repeating-linear-gradient(130deg,#171915,#171915 12px,#24271d 13px,#24271d 14px);border:1px solid #515747;color:#d9ff55;font-size:2rem;font-weight:900;letter-spacing:-.08em}.label{font-size:.75rem;color:#b9c68b}.button,button{padding:.75rem 1rem;color:#12150f;background:#d9ff55;border:0;border-radius:4px;font:inherit;font-weight:750;cursor:pointer;text-decoration:none}button{margin-top:auto}button:hover,.button:hover{background:#edfca8}.cart{border:1px solid #777e55;padding:1rem;background:#1b1d18}.cart ul{padding-left:1.25rem}.cart li button{font-size:.8rem;padding:.2rem .65rem;margin-left:.4rem}footer{padding:2rem 0;border-top:1px solid #444740;color:#aaa;font-size:.82rem}@media(max-width:500px){header{position:static}nav{gap:.65rem}.section{scroll-margin-top:1rem}.hero{padding:3rem 0}.hero h1{font-size:3.4rem}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`;
export function renderUSC(nonce){
 if(!/^[a-zA-Z0-9-]{16,80}$/.test(nonce)) throw Error('invalid nonce');
 const goods=[['hoodie','SIGNATURE HOODIE','Mikina s plánovanou autorskou potlačou USC.'],['cargo','UTILITY CARGO','Nohavice k návrhu streetwear kompletu.'],['tee','OVERSIZED TEE','Tričko s plánovaným znakom USC.'],['set','STREET SET','Koncept druhého kompletu.']];
 const cards=goods.map(([id,n,d])=>`<article class="card"><div class="visual" aria-hidden="true">USW</div><p class="label">KONCEPT · VIZUÁL PRIPRAVUJEME</p><h3>${n}</h3><p>${d}</p><button type="button" data-add="${id}">Skúsiť v košíku</button></article>`).join('');
 return `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>USC • Underground Street Collective</title><style>${css}</style></head><body><header><a class="wordmark" href="#home">U.S.C.</a><nav aria-label="Navigácia"><a href="#personálne">People</a><a href="#vozidla">Mobility</a><a href="#usw">Street Wear</a><a href="#kosik">Košík</a></nav></header><main id="home"><aside class="preview">Predštartový náhľad · koncept značky · nepredávame a neprijímame rezervácie.</aside><section class="hero"><span class="tag">PEOPLE / MOBILITY / STREET CULTURE</span><h1>UNDERGROUND<br>STREET<br>COLLECTIVE.</h1><p>Jedna značka, tri smery. Pripravujeme personálne služby, mobilitu a vlastnú kolekciu streetwear.</p><a class="button" href="#usw">Pozrieť USW koncept</a></section><section class="section" id="personálne"><span class="tag">01 · PEOPLE</span><h2>Personálne služby</h2><div class="grid"><article class="card"><h3>Pre firmy</h3><p>Pripravujeme služby vyhľadávania a koordinácie pracovníkov.</p></article><article class="card"><h3>Pre uchádzačov</h3><p>Pripravujeme prehľad možností a kariérnych kontaktov. Zatiaľ neprijímame osobné údaje.</p></article></div></section><section class="section" id="vozidla"><span class="tag">02 · MOBILITY</span><h2>Prenájom vozidiel</h2><div class="grid">${['Mestské vozidlo','Rodinné vozidlo','Úžitkové vozidlo'].map((n,i)=>`<article class="card"><div class="visual" aria-hidden="true">0${i+1}</div><h3>${n}</h3><p>Ilustračná plánovaná kategória; dostupnosť ani cena nie sú potvrdené.</p></article>`).join('')}</div></section><section class="section" id="usw"><span class="tag">03 · UNDERGROUND STREET WEAR</span><h2>USW · Prvá kolekcia</h2><p>Koncepty, nie reálny sklad. Autorskú potlač doplníme podľa Basterixovej referencie po vizuálnom schválení.</p><div class="grid">${cards}</div></section><section class="section cart" id="kosik"><h2>Demo košík</h2><p id="cart-status" aria-live="polite"></p><ul id="cart-items"></ul><button type="button" id="clear-cart">Vyprázdniť</button><p>Nie je možné zaplatiť ani odoslať objednávku. Košík funguje len počas otvorenia stránky.</p></section><footer>Underground Street Collective · Náhľad vytvorený v Trinity · bez aktívneho predaja.</footer></main><script nonce="${nonce}">${script}</script></body></html>`;
}
export async function publishUSC(bucket,{ownerVerified,requestOrigin}){
 if(!ownerVerified || requestOrigin!=='https://auru.space')return {state:'owner-required'};
 if(typeof bucket?.put!=='function'||typeof bucket?.get!=='function')return {state:'dev-storage-unconfigured'};
 const record=JSON.stringify({template});
 try{
   await bucket.put(key,record,{httpMetadata:{contentType:'application/json'}});
   const stored=await bucket.get(key);
   if(!stored||stored.size>128||await stored.text()!==record)return {state:'dev-storage-unverified'};
   return {state:'stored-private-preview',url:origin+path,receipt:{effect:'dev-preview-storage',artifact:template,stored:true}};
 }catch{return {state:'dev-storage-unavailable'};}
}
export async function serveUSC(request,bucket,{ownerVerified}){
 const url=new URL(request.url);
 if(url.origin!==origin||url.pathname!==path||url.search)return denied(404);
 if(!ownerVerified)return denied(403);
 if(request.method!=='GET')return denied(405);
 if(typeof bucket?.get!=='function')return denied(503);
 try{
 const obj=await bucket.get(key);
 if(!obj)return denied(404);
 if(obj.size>128||await obj.text()!==JSON.stringify({template}))return denied(503);
 const nonce=crypto.randomUUID();
 return new Response(renderUSC(nonce),{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'none'`}});
 }catch{return denied(503);}
}
