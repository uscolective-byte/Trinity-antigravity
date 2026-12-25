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
export function selectWorkingHistory(turns) {
  let bytes=0;
  const output=[];
  for (const turn of turns.slice(-10).reverse()) {
    const next=encoder.encode(JSON.stringify({user:turn.user,assistant:turn.assistant})).length;
    if (bytes+next>12000) break;
    bytes+=next;
    output.unshift({user:turn.user,assistant:turn.assistant});
  }
  return output;
}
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

async function consentBody(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json' || !request.body) return false;
  const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;if(size>128){await reader.cancel();return false;}
      text+=decoder.decode(value,{stream:true});
    }
    const value=JSON.parse(text+decoder.decode());
    return value && Object.getPrototypeOf(value)===Object.prototype && Object.keys(value).length===1 && value.consent===true;
  } catch {return false;} finally {reader.releaseLock();}
}

export async function conversationsRequest(request,url,db,scope) {
  if (!validScope(scope)) return err('verified-account-required',403);
  if (!ready(db)) return err('conversation-storage-unavailable',503);
  const keys=[...url.searchParams.keys()];
  const id=url.searchParams.get('id');
  if (keys.length>1 || keys.some(k=>k!=='id') || (keys.length===1 && !uuid(id))) return err('invalid-conversation-id',400);
  const now=Date.now();
  if (['POST','DELETE'].includes(request.method) && request.headers.get('origin')!==url.origin) return err('origin-not-allowed',403);
  try {
    const key=await keyFor(scope);
    if(request.method==='GET'){
      if(id){
        const record=await readLedger(db,key,id,now);
        return record ? reply({status:'verified-history',...record}) : err('conversation-not-found',404);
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
    const working=selectWorkingHistory(record.turns);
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
    return reply({...outcome,conversation:{id,seq,digest,stored:true,workingTurns:working.length,expiresAt:record.expiresAt}});
  } catch {return err('conversation-storage-unverified',503);}
}
