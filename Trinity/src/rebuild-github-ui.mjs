import { normalizeGitHubIssue, createApprovedGitHubIssue } from './rebuild-github-writer.mjs';
import { normalizeDraftInput, createApprovedDraftPr, themeAccents } from './rebuild-github-draft-pr.mjs';
import { prepareGitHubWrite, listGitHubWrites, executeGitHubWrite } from './rebuild-github-approval.mjs';

export const connectorCatalog = Object.freeze([
  ['GitHub','Schvaľovaný zápis je pripravený. Priamy zápis na main nie je súčasťou modulu.'],
  ['LinkedIn','Nepripojené. Čítanie a publikovanie vyžadujú odlišné oprávnenia.'],
  ['Discord','Nepripojené. Potrebuje výslovný výber servera a kanálov.'],
  ['Replit','Nepripojené. Potrebuje výber konkrétneho projektu.'],
  ['Instagram','Nepripojené. Potrebuje povolenie ku konkrétnemu účtu.'],
  ['Facebook / Meta','Nepripojené. Potrebuje povolenie ku konkrétnej stránke alebo účtu.'],
  ['Vercel','Nepripojené. Potrebuje výber tímu, projektu a prostredia.'],
  ['Slack','Nepripojené k portálu. Potrebuje výber workspace a kanálov.'],
  ['MetaMask','Tréningový náhľad adresy a siete iba na čítanie. Žiadne podpisy, prevody ani platby.'],
  ['Revolut','Nepripojené k portálu. Stav účtu a prijímanie platieb sa overujú samostatne.'],
  ['PayPal','Nepripojené k portálu. Nie je zapnuté vytváranie ani prijímanie platieb.'],
  ['Stripe','Nepripojené k portálu. Nie je zapnuté vytváranie ani prijímanie platieb.'],
  ['Paysafe','Nepripojené k portálu. Nie je zapnuté vytváranie ani prijímanie platieb.'],
  ['Tetrakis','Token ani jeho kontrakt nie sú overené. Bez presmerovania platieb na Base.'],

]);

const headers={'cache-control':'no-store','x-content-type-options':'nosniff',
  'content-security-policy':"default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const escape = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const labels={issue:'GitHub zadanie',documentation:'Nový návrh dokumentácie',theme:'Farba rozhrania'};
const states={pending:'Čaká na schválenie',claimed:'Zápis sa začal; výsledok ešte nemá potvrdenie',
  verified:'GitHub zápis potvrdený',unconfirmed:'Výsledok neoverený; neopakovať naslepo',
  partial:'Čiastočný výsledok, skontroluj GitHub',rejected:'Požiadavka bola zamietnutá'};
const configured=(env,kind)=>{
  if(env?.REBUILD_MODE!=='access-portal')return false;
  const token=kind==='issue'?env.TRINITY_GITHUB_ISSUES_TOKEN:env.TRINITY_GITHUB_DRAFT_TOKEN;
  return typeof token==='string'&&/^[A-Za-z0-9_]{16,512}$/u.test(token);
};
const json=(body,status)=>Response.json(body,{status,headers});
const render=(body,prefix,status=200)=>new Response('<!doctype html><html lang="sk"><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width, initial-scale=1"><title>GitHub · Trinity</title>'+
  '<link rel="stylesheet" href="'+escape(prefix)+'/ops.css"><main class="ops">'+body+'</main>',{
    status,headers:{...headers,'content-type':'text/html; charset=utf-8'},
  });
const titleInput=(limit=100)=>'<label>Názov <input type="text" name="title" required maxlength="'+limit+'"></label>';
const displayAccent = accent => ({blue:'modrá',violet:'fialová',orange:'oranžová'})[accent] ?? 'neznáma';
const back=prefix=>'<nav><a href="'+escape(prefix)+'/">Trinity</a> · <a href="'+escape(prefix)+'/settings">Nastavenia</a></nav>';
function renderForm(kind,prefix){
  const button='<button type="submit">Pripraviť na schválenie</button>';
  const fields={
    issue:titleInput(200)+'<label>Obsah <textarea name="body" rows="3" maxlength="7000"></textarea></label>',
    documentation:titleInput()+'<label>Názov súboru (napr. novy-navrh) <input type="text" name="slug" required maxlength="60" pattern="[a-z0-9]+(?:-[a-z0-9]+)*"></label>'+
      '<label>Obsah Markdown <textarea name="markdown" rows="5" required maxlength="8000"></textarea></label>',
    theme:'<label>Nová farba <select name="accent">'+Object.keys(themeAccents).map(x=>'<option value="'+x+'">'+escape(displayAccent(x))+'</option>').join('')+'</select></label>',
  };
  return '<section><h2>'+labels[kind]+'</h2><form method="post" action="'+escape(prefix)+'/github">'+
    '<input type="hidden" name="intent" value="prepare"><input type="hidden" name="kind" value="'+kind+'">'+fields[kind]+button+'</form></section>';
}
function renderRow(row,env,prefix){
  const args=row.args, active=row.state==='pending'&&row.expires_at>=Date.now();
  const status=row.state==='pending'&&!active?'Platnosť návrhu vypršala':states[row.state]??'Neznámy stav';
  const lines=row.kind==='theme'
    ? '<p>Farba: '+escape(displayAccent(args.accent))+' <code>'+escape(themeAccents[args.accent])+'</code></p><p>Cieľ: <code>Trinity/src/rebuild-theme.mjs</code></p>'
    : '<p>'+escape(args.title)+'</p>'+(row.kind==='documentation'?'<p>Cieľ: <code>docs/trinity/drafts/'+escape(args.slug)+'.md</code></p>':'')+
      '<pre class="github-preview">'+escape(args.body??args.markdown)+'</pre>';
  const button=active&&configured(env,row.kind)
    ? '<form method="post" action="'+escape(prefix)+'/github"><input type="hidden" name="intent" value="execute">'+
      '<input type="hidden" name="approvalId" value="'+escape(row.id)+'"><input type="hidden" name="argsHash" value="'+escape(row.args_hash)+'">'+
      '<button type="submit" value="approved">'+(row.kind==='issue'?'Schváliť a založiť zadanie':'Schváliť a vytvoriť Draft PR')+'</button></form>'
    : active ? '<p>Zápis zatiaľ nie je povolený v tomto prostredí alebo chýba pripojenie.</p>' : '';
  return '<li id="'+escape(row.id)+'"><h3>'+escape(labels[row.kind])+'</h3><p><strong>'+escape(status)+'</strong></p>'+lines+
    '<details><summary>ID a SHA-256</summary><p><code>'+escape(row.id)+'</code></p><p><code>'+escape(row.args_hash)+'</code></p></details>'+
    (row.result_summary?'<p>'+escape(row.result_summary)+'</p>':'')+
    (row.result_url&&row.state==='verified'?'<p><a href="'+escape(row.result_url)+'">Otvoriť výsledok na GitHube</a></p>':'')+button+'</li>';
}
async function readForm(request) {
  const size=Number(request.headers.get('content-length'));
  if(!request.body||size>52000)return null;
  const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,raw='';
  try{
    while (true) {
      const part=await reader.read();
      if(part.done)break;
      bytes+=part.value.byteLength;
      if(bytes>52000){reader.cancel().catch(()=>{});return null;}
      raw+=decoder.decode(part.value,{stream:true});
    }
    const form=new URLSearchParams(raw+decoder.decode());
    if(new Set(form.keys()).size!==[...form.keys()].length)return null;
    return Object.fromEntries(form);
  }catch{return null;}finally{reader.releaseLock();}
}
const fieldsValid=(form,fields)=>Object.keys(form).sort().join(',')===fields;
const go=(prefix,id)=>new Response(null,{status:303,headers:{...headers,location:prefix+'/github'+(id?'#'+id:'')}});
const execute=(env)=>(kind,args,id)=>kind==='issue'
  ? createApprovedGitHubIssue(env,args).then(x=>x.status==='created'?{state:'verified',url:x.issueUrl}:
    {state:x.status==='rejected'?'rejected':'unconfirmed'})
  : createApprovedDraftPr(env,{...args,approvalId:id}).then(x=>x.ok&&x.state==='draft_pr_verified'
    ? {state:'verified',url:x.url}
    : {state:x.lastVerified==='branch_created'||x.lastVerified==='commit_created'?'partial':
       x.state==='indeterminate'?'unconfirmed':'rejected',
       summary:x.lastVerified==='branch_created'||x.lastVerified==='commit_created'?'Overená vetva: '+x.branch:null});

export async function handleGitHubWorkspace(request,url,prefix,env,scope){
  if(url.pathname!==prefix+'/github')return null;
  if(url.search)return json({error:'not-found'},404);
  if(!scope)return json({error:'verified-owner-required'},403);
  const db=env.OPS_TICKETS;
  if(!db?.prepare)return json({error:'github-approval-store-unavailable'},503);
  try{
    const rows=await listGitHubWrites(db,scope);
    if(request.method==='GET'){
      const status=configured(env,'issue')||configured(env,'theme')
        ? 'Poverenie je nastavené; spojenie potvrdí až odpoveď GitHubu.'
        : 'Zápis nie je pripojený. Návrh sa dá pripraviť, ale neodošle sa na GitHub.';
      return render(back(prefix)+'<h1>GitHub · Zmeny Trinity</h1><p>Cieľ: <strong>uscolective-byte/Trinity-antigravity</strong>. '+status+
        '</p><p>Do návrhov nevkladaj heslá ani kľúče. PR vznikne na novej vetve; main ani Cloudflare sa automaticky nemenia.</p>'+
        ['theme','issue','documentation'].map(kind=>renderForm(kind,prefix)).join('')+
        '<section><h2>Moje návrhy</h2>'+(rows.length?'<ol>'+rows.map(r=>renderRow(r,env,prefix)).join('')+'</ol>':'<p>Zatiaľ bez návrhov.</p>')+
        '</section>',prefix);
    }
    if(request.method!=='POST')return new Response(null,{status:405,headers:{...headers,allow:'GET, POST'}});
    if(request.headers.get('origin')!==url.origin)return json({error:'origin-not-allowed'},403);
    if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded')return json({error:'unsupported-media-type'},415);
    const form=await readForm(request);
    if(!form)return json({error:'invalid-or-oversize-form'},400);
    if(form.intent==='prepare'){
      let args=null;
      if(form.kind==='issue'&&fieldsValid(form,'body,intent,kind,title'))args=normalizeGitHubIssue({title:form.title,body:form.body});
      if(form.kind==='documentation'&&fieldsValid(form,'intent,kind,markdown,slug,title'))args=normalizeDraftInput({slug:form.slug,title:form.title,markdown:form.markdown});
      if(form.kind==='theme'&&fieldsValid(form,'accent,intent,kind'))args=normalizeDraftInput({kind:'theme',accent:form.accent});
      if(!args)return json({error:'invalid-arguments'},400);
      const draft=await prepareGitHubWrite(db,scope,form.kind,args);
      return draft.id?go(prefix,draft.id):json({error:'invalid-or-sensitive-arguments'},400);
    }
    if(form.intent==='execute'&&fieldsValid(form,'approvalId,argsHash,intent')){
      const row=rows.find(x=>x.id===form.approvalId&&x.args_hash===form.argsHash);
      if(!row)return json({error:'not-found'},404);
      if(!configured(env,row.kind))return json({error:'github-write-not-configured'},503);
      const result=await executeGitHubWrite(db,scope,form.approvalId,form.argsHash,execute(env));
      return ['verified','rejected','unconfirmed','partial'].includes(result.state)?go(prefix,row.id):json({error:result.state},409);
    }
    return json({error:'invalid-form'},400);
  }catch{return json({error:'github-receipt-or-store-unconfirmed',retryAutomatically:false},503);}
}
