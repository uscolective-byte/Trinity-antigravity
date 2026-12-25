const retentionMs = 30 * 24 * 60 * 60 * 1000;
const maxTurns = 200, maxConversations = 50;
const encoder = new TextEncoder();
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const validScope = scope => typeof scope === 'string' && /^access-portal:[^\s,@]+@[^\s,@]+$/.test(scope) && scope.length <= 268;
const sensitive = /(?:bearer\s+|-----BEGIN |(?:password|heslo|token|secret|api[_ -]?key|cookie|authorization)\s*(?:[:=]|\bis\b|\bje\b)|gh[pousr]_|github_pat_|sk-[a-zA-Z0-9_-]{16,}|cfat_[A-Za-z0-9_-]+)/iu;
const noStore = {'cache-control':'no-store','x-content-type-options':'nosniff'};
const reply = (data,status=200) => Response.json(data,{status,headers:noStore});
const err = (error,status) => reply({error},status);
const ready = db => typeof db?.prepare === 'function' && typeof db?.batch === 'function';
const validText = (value,max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !value.includes('\0') && !sensitive.test(value);
const hash = async input => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(input)))),n=>n.toString(16).padStart(2,'0')).join('');
const keyFor = scope => hash(['trinity-durable-scope-v1',scope]);
const checksum = (key,id,seq,user,assistant,recordedAt) => hash(['trinity-durable-turn-v1',key,id,seq,user,assistant,recordedAt]);
const queryConvo = (db,key,id,now) => db.prepare('SELECT id,created_at,expires_at,next_seq FROM rebuild_conversations WHERE scope_hash=? AND id=? AND expires_at>?').bind(key,id,now);
function validConvo(row,id,now) {
  return row && row.id === id && Number.isSafeInteger(row.created_at) && Number.isSafeInteger(row.expires_at) &&
    row.expires_at > now && Number.isSafeInteger(row.next_seq) && row.next_seq >= 1 && row.next_seq <= maxTurns + 1;
}

// Exact persisted turns stay separate from the model's bounded working context.
// Never partially truncate a turn or silently rewrite/summarize the raw ledger.
function selectWorkingTurns(turns) {
  let bytes=0;
  const output=[];
  for (const turn of turns.slice(-10).reverse()) {
    const next=encoder.encode(JSON.stringify({user:turn.user,assistant:turn.assistant})).length;
    if (bytes+next>12000) break;
    bytes+=next;
    output.unshift(turn);
  }
  return output;
}
export function selectWorkingHistory(turns) {
  return selectWorkingTurns(turns).map(({user,assistant})=>({user,assistant}));
}
const sourceRef = turn => ({seq:turn.seq,digest:turn.digest,recordedAt:turn.recordedAt});
async function readLedger(db,key,id,now) {
  // D1 batch returns a single transaction snapshot. Reject gaps and altered rows.
  const snapshot = await db.batch([queryConvo(db,key,id,now),
    db.prepare(`SELECT seq,user_text,assistant_text,recorded_at,digest
      FROM rebuild_conversation_turns WHERE scope_hash=? AND conversation_id=?
      ORDER BY seq LIMIT 201`).bind(key,id)]);
  if (!Array.isArray(snapshot) || snapshot.length!==2 || !snapshot.every(r=>r.success)) throw Error('unverified');
  const row=snapshot[0].results?.[0];
  if (!row) return null;
  if (!validConvo(row,id,now) || !Array.isArray(snapshot[1].results) ||
      snapshot[1].results.length !== row.next_seq-1) throw Error('unverified');
  const turns=[];
  for (const t of snapshot[1].results) {
    if (t.seq!==turns.length+1 || !validText(t.user_text,4000) || !validText(t.assistant_text,8000) ||
        !Number.isSafeInteger(t.recorded_at) || t.recorded_at<row.created_at || t.recorded_at>=row.expires_at ||
        t.digest !== await checksum(key,id,t.seq,t.user_text,t.assistant_text,t.recorded_at)) throw Error('unverified');
    turns.push({seq:t.seq,user:t.user_text,assistant:t.assistant_text,recordedAt:t.recorded_at,digest:t.digest});
  }
  return {id,createdAt:row.created_at,expiresAt:row.expires_at,nextSeq:row.next_seq,turns};
}

async function readBoundedObject(request,maxBytes=128) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json' || !request.body) return false;
  const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;if(size>maxBytes){await reader.cancel();return false;}
      text+=decoder.decode(value,{stream:true});
    }
    const value=JSON.parse(text+decoder.decode());
    return value && Object.getPrototypeOf(value)===Object.prototype ? value : null;
  } catch {return false;} finally {reader.releaseLock();}
}

async function consentBody(request) {
  const value=await readBoundedObject(request);
  return value && Object.keys(value).length===1 && value.consent===true;
}
const integerParam = (text,min,max) => typeof text==='string' && /^(?:0|[1-9][0-9]*)$/.test(text) &&
  Number.isSafeInteger(Number(text)) && Number(text)>=min && Number(text)<=max ? Number(text) : null;

export async function conversationsRequest(request,url,db,scope) {
  if (!validScope(scope)) return err('verified-account-required',403);
  if (!ready(db)) return err('conversation-storage-unavailable',503);
  const keys=[...url.searchParams.keys()];
  const id=url.searchParams.get('id');
  const paged=keys.some(k=>k!=='id');
  if (new Set(keys).size!==keys.length || keys.some(k=>!['id','after','limit','through'].includes(k)) ||
      (keys.includes('id') && !uuid(id)) || (paged && (!id || request.method!=='GET'))) return err('invalid-conversation-query',400);
  const after=url.searchParams.has('after')?integerParam(url.searchParams.get('after'),0,maxTurns):0;
  const limit=url.searchParams.has('limit')?integerParam(url.searchParams.get('limit'),1,50):20;
  const throughParam=url.searchParams.has('through')?integerParam(url.searchParams.get('through'),0,maxTurns):undefined;
  if(after===null||limit===null||throughParam===null)return err('invalid-conversation-query',400);
  const now=Date.now();
  if (['POST','DELETE'].includes(request.method) && request.headers.get('origin')!==url.origin) return err('origin-not-allowed',403);
  try {
    const key=await keyFor(scope);
    if(request.method==='GET'){
      if(id){
        const record=await readLedger(db,key,id,now);
        if(!record)return err('conversation-not-found',404);
        if(!paged)return reply({status:'verified-history',...record});
        const through=throughParam??record.nextSeq-1;
        if(through>record.nextSeq-1||after>through)return err('invalid-conversation-query',400);
        const turns=record.turns.filter(t=>t.seq>after&&t.seq<=through).slice(0,limit);
        const last=turns.at(-1)?.seq??after;
        return reply({status:'verified-history-page',id,createdAt:record.createdAt,expiresAt:record.expiresAt,
          turns,through,nextAfter:last<through?last:null});
      }
      const result=await db.prepare(`SELECT id,created_at AS createdAt,expires_at AS expiresAt,next_seq-1 AS turnCount
        FROM rebuild_conversations WHERE scope_hash=? AND expires_at>? ORDER BY created_at DESC,id DESC LIMIT 50`).bind(key,now).all();
      if (!result.success || !Array.isArray(result.results)) throw Error('read');
      return reply({status:'verified-list',conversations:result.results,retentionDays:30,maxTurns});
    }
    if(request.method==='POST'){
      if(id || !await consentBody(request))return err('explicit-30-day-storage-consent-required',400);
      const newId=crypto.randomUUID(), expires=now+retentionMs;
      // Physically purge only this verified login's past-due rows; also reject
      // reads after expiry even if this login never returns to perform cleanup.
      const batch=await db.batch([
        db.prepare(`DELETE FROM rebuild_conversation_turns WHERE scope_hash=? AND conversation_id IN
          (SELECT id FROM rebuild_conversations WHERE scope_hash=? AND expires_at<=?)`).bind(key,key,now),
        db.prepare('DELETE FROM rebuild_conversations WHERE scope_hash=? AND expires_at<=?').bind(key,now),
        db.prepare(`INSERT INTO rebuild_conversations(scope_hash,id,created_at,expires_at)
          SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM rebuild_conversations WHERE scope_hash=?)<?`).bind(key,newId,now,expires,key,maxConversations),
        queryConvo(db,key,newId,now)
      ]);
      if(!batch.every(r=>r.success))throw Error('create');
      if(!batch[3].results?.length)return err('conversation-limit-reached',409);
      if(!validConvo(batch[3].results[0],newId,now))throw Error('readback');
      return reply({status:'conversation-created',id:newId,createdAt:now,expiresAt:expires,maxTurns},201);
    }
    if(request.method==='DELETE'){
      if(!id)return err('invalid-conversation-id',400);
      // Verify owner-scoped physical deletion of both tables; unknown ID is
      // deliberately indistinguishable regardless of another account's data.
      const batch=await db.batch([
        db.prepare('DELETE FROM rebuild_conversation_turns WHERE scope_hash=? AND conversation_id=?').bind(key,id),
        db.prepare('DELETE FROM rebuild_conversations WHERE scope_hash=? AND id=?').bind(key,id),
        db.prepare('SELECT id FROM rebuild_conversations WHERE scope_hash=? AND id=?').bind(key,id),
        db.prepare('SELECT seq FROM rebuild_conversation_turns WHERE scope_hash=? AND conversation_id=? LIMIT 1').bind(key,id)
      ]);
      if(!batch.every(r=>r.success)||batch[2].results.length||batch[3].results.length)throw Error('delete');
      return reply({status:'conversation-absent',id});
    }
    return new Response(null,{status:405,headers:{...noStore,allow:'GET, POST, DELETE'}});
  } catch {return err('conversation-storage-unverified',503);}
}

// Deterministic literal search; never call inference or allow a caller to
// provide a login scope. The body (not a URL query) carries search text.
export async function searchConversationHistory(request,url,db,scope) {
  if(!validScope(scope))return err('verified-account-required',403);
  if(request.method!=='POST')return new Response(null,{status:405,headers:{...noStore,allow:'POST'}});
  if(request.headers.get('origin')!==url.origin)return err('origin-not-allowed',403);
  if(url.search||!ready(db))return err(url.search?'invalid-recall-request':'conversation-storage-unavailable',url.search?400:503);
  const input=await readBoundedObject(request,2048);
  if(!input||Object.keys(input).some(k=>!['query','conversationId','limit','cursor'].includes(k))||
     !validText(input.query,128)||(Object.hasOwn(input,'conversationId')&&!uuid(input.conversationId))||
     (Object.hasOwn(input,'limit')&&(!Number.isSafeInteger(input.limit)||input.limit<1||input.limit>20)))
    return err('invalid-or-sensitive-recall-request',400);
  const cursor=input.cursor;
  if(Object.hasOwn(input,'cursor')&&(!cursor||Object.getPrototypeOf(cursor)!==Object.prototype||Object.keys(cursor).length!==2||
    !uuid(cursor.conversationId)||!Number.isSafeInteger(cursor.seq)||cursor.seq<1||cursor.seq>maxTurns||
    (input.conversationId&&cursor.conversationId!==input.conversationId)))return err('invalid-recall-cursor',400);
  try{
    const key=await keyFor(scope), now=Date.now(), limit=input.limit??10, q=input.query.trim();
    const result=await db.prepare(`SELECT c.id,c.created_at,c.expires_at,c.next_seq,
      t.seq,t.user_text,t.assistant_text,t.recorded_at,t.digest
      FROM rebuild_conversation_turns AS t JOIN rebuild_conversations AS c
      ON c.scope_hash=t.scope_hash AND c.id=t.conversation_id
      WHERE t.scope_hash=? AND c.expires_at>? AND (? IS NULL OR c.id=?)
      AND (c.id>? OR (c.id=? AND t.seq>?))
      AND (instr(lower(t.user_text),lower(?))>0 OR instr(lower(t.assistant_text),lower(?))>0)
      ORDER BY c.id,t.seq LIMIT ?`)
      .bind(key,now,input.conversationId??null,input.conversationId??null,cursor?.conversationId??'',
        cursor?.conversationId??'',cursor?.seq??0,q,q,limit+1).all();
    if(!result.success||!Array.isArray(result.results)||result.results.length>limit+1)throw Error('read');
    const hits=[];
    for(const t of result.results){
      if(!uuid(t.id)||!validConvo(t,t.id,now)||!Number.isSafeInteger(t.seq)||t.seq<1||t.seq>=t.next_seq||
         !validText(t.user_text,4000)||!validText(t.assistant_text,8000)||!Number.isSafeInteger(t.recorded_at)||
         t.recorded_at<t.created_at||t.recorded_at>=t.expires_at||
         t.digest!==await checksum(key,t.id,t.seq,t.user_text,t.assistant_text,t.recorded_at))throw Error('integrity');
      hits.push({conversationId:t.id,seq:t.seq,user:t.user_text,assistant:t.assistant_text,
        recordedAt:t.recorded_at,digest:t.digest});
    }
    const more=hits.length>limit, page=hits.slice(0,limit), last=page.at(-1);
    return reply({status:'verified-recall',results:page,nextCursor:more?{conversationId:last.conversationId,seq:last.seq}:null,
      evidence:'matching-stored-turns-only',actionReceipts:[]});
  }catch{return err('conversation-storage-unverified',503);}
}

// Intentionally limited to this opt-in D1 transcript feature, NOT an account-wide
// GDPR promise. Raw credentials, login hashes and counts never enter the receipt.
export async function eraseDurableTextMemory(request,url,db,scope) {
  if(!validScope(scope))return err('verified-account-required',403);
  if(request.method!=='POST')return new Response(null,{status:405,headers:{...noStore,allow:'POST'}});
  if(request.headers.get('origin')!==url.origin)return err('origin-not-allowed',403);
  if(url.search)return err('invalid-erasure-request',400);
  const value=await readBoundedObject(request);
  if(!value||Object.keys(value).length!==1||value.confirm!=='ERASE_SAVED_TEXT_MEMORY')
    return err('explicit-erasure-confirmation-required',400);
  if(!ready(db))return err('conversation-storage-unavailable',503);
  try{
    const key=await keyFor(scope), id=crypto.randomUUID(), recordedAt=Date.now();
    const batch=await db.batch([
      db.prepare('DELETE FROM rebuild_conversation_turns WHERE scope_hash=?').bind(key),
      db.prepare('DELETE FROM rebuild_conversations WHERE scope_hash=?').bind(key),
      db.prepare('SELECT seq FROM rebuild_conversation_turns WHERE scope_hash=? LIMIT 1').bind(key),
      db.prepare('SELECT id FROM rebuild_conversations WHERE scope_hash=? LIMIT 1').bind(key),
      db.prepare(`INSERT INTO rebuild_durable_erasure_receipts(id,recorded_at,category)
        SELECT ?,?,'durable-text' WHERE NOT EXISTS(SELECT 1 FROM rebuild_conversation_turns WHERE scope_hash=?)
        AND NOT EXISTS(SELECT 1 FROM rebuild_conversations WHERE scope_hash=?)`).bind(id,recordedAt,key,key),
      db.prepare('SELECT id,recorded_at,category FROM rebuild_durable_erasure_receipts WHERE id=?').bind(id)
    ]);
    if(!batch.every(r=>r.success)||batch[2].results.length||batch[3].results.length||
       batch[4].meta?.changes!==1||batch[5].results?.[0]?.id!==id||
       batch[5].results[0].recorded_at!==recordedAt||batch[5].results[0].category!=='durable-text')
      throw Error('unverified');
    return reply({status:'verified-saved-text-erasure',receipt:{id,recordedAt,category:'durable-text'},
      scope:'this-verified-login-saved-text-transcripts',remainingCoverage:'not-account-wide-erasure',
      notErased:['separate-profile-and-note-storage','tool-artifacts-and-r2','vector-indexes','provider-logs-and-backups']});
  }catch{return err('conversation-storage-unverified',503);}
}

export async function durableMessage({db,scope,id,message,generate}) {
  if(!validScope(scope))return err('verified-account-required',403);
  if(!uuid(id))return err('invalid-conversation-id',400);
  if(!validText(message,4000))return err('invalid-or-sensitive-message-not-saved',400);
  if(/^\s*\//u.test(message))return err('saved-text-chat-does-not-run-commands',400);
  if(!ready(db))return err('conversation-storage-unavailable',503);
  try {
    const key=await keyFor(scope), record=await readLedger(db,key,id,Date.now());
    if(!record)return err('conversation-not-found',404);
    if(record.turns.length>=maxTurns)return err('conversation-limit-reached',409);
    const selected=selectWorkingTurns(record.turns);
    const working=selected.map(({user,assistant})=>({user,assistant}));
    const generated=await generate(message,working);
    if(!generated.ok)return generated;
    const outcome=await generated.json();
    if(outcome.status!=='generated-text' || !validText(outcome.text,8000) ||
       !Array.isArray(outcome.actionReceipts) || outcome.actionReceipts.length!==0)return err('unverified-or-sensitive-response-not-saved',422);
    const now=Date.now(), seq=record.nextSeq, digest=await checksum(key,id,seq,message,outcome.text,now);
    if(now>=record.expiresAt)return err('conversation-not-found',404);
    // Compare-and-swap after model completion. A concurrent send or delete
    // cannot silently overwrite a turn or resurrect a removed conversation.
    const batch=await db.batch([
      db.prepare(`INSERT INTO rebuild_conversation_turns(scope_hash,conversation_id,seq,user_text,assistant_text,recorded_at,digest)
        SELECT scope_hash,id,?,?,?,?,? FROM rebuild_conversations WHERE scope_hash=? AND id=? AND expires_at>? AND next_seq=?`)
        .bind(seq,message,outcome.text,now,digest,key,id,now,seq),
      db.prepare(`UPDATE rebuild_conversations SET next_seq=next_seq+1 WHERE scope_hash=? AND id=? AND expires_at>?
        AND next_seq=? AND EXISTS (SELECT 1 FROM rebuild_conversation_turns WHERE scope_hash=? AND conversation_id=? AND seq=? AND digest=?)`)
        .bind(key,id,now,seq,key,id,seq,digest),
      db.prepare('SELECT digest,user_text,assistant_text FROM rebuild_conversation_turns WHERE scope_hash=? AND conversation_id=? AND seq=?').bind(key,id,seq),
      queryConvo(db,key,id,now)
    ]);
    if(!batch.every(r=>r.success))throw Error('write');
    const saved=batch[2].results?.[0],after=batch[3].results?.[0];
    if(batch[0].meta?.changes!==1||batch[1].meta?.changes!==1||saved?.digest!==digest||
       saved?.user_text!==message||saved?.assistant_text!==outcome.text||after?.next_seq!==seq+1)
      return err('conversation-changed-retry-after-read',409);
    return reply({...outcome,conversation:{id,seq,digest,stored:true,workingTurns:working.length,workingSourceTurns:selected.map(sourceRef),expiresAt:record.expiresAt}});
  } catch {return err('conversation-storage-unverified',503);}
}
