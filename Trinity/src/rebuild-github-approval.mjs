const enc = new TextEncoder();
const repo = 'uscolective-byte/Trinity-antigravity';
const ttl = 15 * 60 * 1000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const hex = /^[0-9a-f]{64}$/u;
const kinds = new Set(['issue','documentation','theme']);
const endStates = new Set(['verified','unconfirmed','rejected','partial']);
const scopeValid = (scope) => typeof scope==='string' && scope.length>0 && scope.length<=512;
const secretLike = /(?:bearer\s+|-----BEGIN |(?:password|heslo|token|secret|api[_ -]?key)\s*[:=]|gh[pousr]_|github_pat_|sk-[A-Za-z0-9_-]{16,})/iu;
async function hash(values) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify(values))));
  return Array.from(b, x=>x.toString(16).padStart(2,'0')).join('');
}
const ownerKey = scope => hash(['trinity-github-owner-v1',scope]);
const argsKey = (kind,json) => hash(['trinity-github-approval-v1',repo,kind,json]);

export async function prepareGitHubWrite(db,scope,kind,args) {
  if (!scopeValid(scope)||!kinds.has(kind)||!args||typeof args!=='object') return {state:'invalid'};
  const json=JSON.stringify(args);
  if (!json||enc.encode(json).length>16000||secretLike.test(json)) return {state:'invalid'};
  const [owner,digest]=await Promise.all([ownerKey(scope),argsKey(kind,json)]);
  const id=crypto.randomUUID(), time=Date.now();
  const row=await db.prepare(`
    INSERT INTO rebuild_github_approvals(id,scope_hash,args_hash,kind,args_json,state,created_at,expires_at)
    VALUES(?,?,?,?,?,'pending',?,?) RETURNING id,args_hash,kind,state,expires_at
  `).bind(id,owner,digest,kind,json,time,time+ttl).first();
  if(!row||row.id!==id||row.args_hash!==digest||row.state!=='pending') throw Error('approval-write-unconfirmed');
  return {...row,args};
}

export async function listGitHubWrites(db,scope) {
  if(!scopeValid(scope)) return [];
  const x=await db.prepare(`
    SELECT id,args_hash,kind,args_json,state,expires_at,result_url,result_summary
    FROM rebuild_github_approvals WHERE scope_hash=? ORDER BY created_at DESC,id DESC LIMIT 20
  `).bind(await ownerKey(scope)).all();
  return x.results.map(({args_json,...row})=>({...row,args:JSON.parse(args_json)}));
}

function verifiedUrl(kind,url) {
  const tail=kind==='issue'?'issues':'pull';
  return typeof url==='string' && new RegExp('^https://github\\.com/'+repo+'/'+tail+'/[1-9][0-9]{0,15}$','u').test(url);
}

export async function executeGitHubWrite(db,scope,id,digest,execute) {
  if(!scopeValid(scope)||!uuid.test(id)||!hex.test(digest)||typeof execute!=='function')return {state:'invalid'};
  const owner=await ownerKey(scope);
  const rec=await db.prepare(`
    SELECT kind,args_json FROM rebuild_github_approvals
    WHERE id=? AND scope_hash=? AND args_hash=? AND state='pending' AND expires_at>=?
  `).bind(id,owner,digest,Date.now()).first();
  if(!rec||!kinds.has(rec.kind)||await argsKey(rec.kind,rec.args_json)!==digest)return {state:'not-pending'};
  const args=JSON.parse(rec.args_json);
  const claim=await db.prepare(`
    UPDATE rebuild_github_approvals SET state='claimed'
    WHERE id=? AND scope_hash=? AND args_hash=? AND state='pending' AND expires_at>=?
    RETURNING id
  `).bind(id,owner,digest,Date.now()).first();
  if(!claim)return {state:'not-pending'};
  let result;
  try { result=await execute(rec.kind,args,id); }
  catch { result={state:'unconfirmed'}; }
  let state=endStates.has(result?.state)?result.state:'unconfirmed';
  const url=state==='verified'&&verifiedUrl(rec.kind,result?.url)?result.url:null;
  if(state==='verified'&&!url)state='unconfirmed';
  const summary=typeof result?.summary==='string'?result.summary.slice(0,160):null;
  const finish=await db.prepare(`
    UPDATE rebuild_github_approvals SET state=?,result_url=?,result_summary=? WHERE id=? AND scope_hash=? AND state='claimed'
    RETURNING id,state,result_url
  `).bind(state,url,summary,id,owner).first();
  if(!finish||finish.id!==id||finish.state!==state||finish.result_url!==url)throw Error('receipt-write-unconfirmed');
  return {state,url};
}
