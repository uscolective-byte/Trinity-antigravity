// Account preferences are not authorization, identity claims, or conversation history.
const validFocus = new Set(['all','building','research','business']);
const sensitive = /(?:bearer\s+|-----BEGIN |(?:password|heslo|token|secret|api[_ -]?key)\s*[:=]|gh[pousr]_|github_pat_|sk-[a-zA-Z0-9_-]{16,})/iu;
const security = {'cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const reply = (error, status, extra={}) => Response.json({error}, {status,headers:{...security,...extra}});
const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// Scope is computed exclusively from the verified Access callback, never from URL/body/header claims.
export function accountProfileScope(env, verifiedEmail) {
  if (!['access-portal','access-training'].includes(env?.REBUILD_MODE) ||
      typeof verifiedEmail !== 'string' || !/^[^\s,@]+@[^\s,@]+$/u.test(verifiedEmail) ||
      verifiedEmail.length > 254) return null;
  return env.REBUILD_MODE + ':' + verifiedEmail.toLowerCase();
}
async function keyFor(scope) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['account-profile-v1',scope]))));
  return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
}
async function getProfile(db,key) {
  return await db.prepare('SELECT nickname,focus,revision FROM rebuild_account_profiles WHERE scope_hash=?').bind(key).first();
}
export async function accountProfileSummary(db,scope) {
  if (!scope || !db?.prepare) return {state:'unavailable'};
  try {
    const row=await getProfile(db,await keyFor(scope));
    return row?{state:'verified',nickname:row.nickname,focus:row.focus}:{state:'empty'};
  } catch { return {state:'unavailable'}; }
}
async function formFields(request) {
  const reader=request.body?.getReader();
  if(!reader)return null;
  try {
    let count=0,text='';const decoder=new TextDecoder('utf-8',{fatal:true});
    while(true){
      const {value,done}=await reader.read();if(done)break;
      count+=value.byteLength;
      if(count>2048){reader.cancel().catch(()=>{});return null;}
      text+=decoder.decode(value,{stream:true});
    }
    const fields=new URLSearchParams(text+decoder.decode());
    const keys=[...fields.keys()].sort().join(',');
    if(keys==='operation'&&fields.get('operation')==='delete')return {operation:'delete'};
    if(keys!=='focus,nickname,operation'||fields.get('operation')!=='save')return null;
    const nickname=fields.get('nickname').trim(),focus=fields.get('focus');
    if(!nickname||nickname.length>48||/\p{C}/u.test(nickname)||sensitive.test(nickname)||!validFocus.has(focus))return null;
    return {operation:'save',nickname,focus};
  }catch{return null;}finally{reader.releaseLock();}
}
function profilePage(prefix,row) {
  const choices=[['all','No focus'],['building','Building'],['research','Research'],['business','Business']].map(([value,label])=>'<option value="'+value+'"'+(row?.focus===value?' selected':'')+'>'+label+'</option>').join('');
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>My account profile</title><link rel="stylesheet" href="'+prefix+'/ops.css"><main><a href="'+prefix+'/">Back to workspace</a><h1>My account profile</h1><p>Saved for the currently verified account in this environment. No privileges or other accounts are changed. This does not save chat history. Use a nickname, never a secret.</p><form method="post" action="'+prefix+'/account/profile"><input type="hidden" name="operation" value="save"><label for="nickname">Nickname</label><input id="nickname" name="nickname" required maxlength="48" autocomplete="off" value="'+escape(row?.nickname??'')+'"><label for="focus">Focus</label><select name="focus" id="focus">'+choices+'</select><button type="submit">Save my profile</button></form>'+(row?'<p>Stored profile verified.</p><form method="post" action="'+prefix+'/account/profile"><input type="hidden" name="operation" value="delete"><button type="submit">Delete my saved profile</button></form>':'<p>No saved profile.</p>')+'<p>In chat, /profile reads your saved preferences.</p></main></html>',{headers:{...security,'content-type':'text/html; charset=utf-8'}});
}
export async function handleAccountProfile(request,url,prefix,db,scope){
  if(!scope)return reply('verified-account-required',403);
  if(url.search)return reply('not-found',404);
  if(!['GET','POST'].includes(request.method))return reply('method-not-allowed',405,{allow:'GET, POST'});
  if(!db?.prepare||!db?.batch)return reply('profile-storage-unavailable',503);
  try{
    const key=await keyFor(scope);
    if(request.method==='GET')return profilePage(prefix,await getProfile(db,key));
    if(request.headers.get('origin')!==url.origin)return reply('origin-not-allowed',403);
    if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded')return reply('unsupported-media-type',415);
    const input=await formFields(request);if(!input)return reply('invalid-profile',400);
    const revision=crypto.randomUUID();
    const update=input.operation==='save'?db.prepare(`INSERT INTO rebuild_account_profiles(scope_hash,nickname,focus,revision,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(scope_hash) DO UPDATE SET nickname=excluded.nickname, focus=excluded.focus, revision=excluded.revision, updated_at=excluded.updated_at`).bind(key,input.nickname,input.focus,revision,Date.now()):db.prepare('DELETE FROM rebuild_account_profiles WHERE scope_hash=?').bind(key);
    const read=db.prepare('SELECT nickname,focus,revision FROM rebuild_account_profiles WHERE scope_hash=?').bind(key);
    const result=await db.batch([update,read]);
    const rows=result[1]?.results;
    if(!result.every(r=>r.success)||!Array.isArray(rows)||(input.operation==='save'?(rows.length!==1||rows[0].revision!==revision||rows[0].nickname!==input.nickname||rows[0].focus!==input.focus):rows.length!==0))return reply('profile-change-unverified',503);
    return new Response(null,{status:303,headers:{...security,location:prefix+'/account/profile'}});
  }catch{return reply('profile-storage-unavailable',503);}
}
