// Trinity Gmail repair candidate. This is separate from authentication-only Google sign-in.
// Actual mail retrieval is owner-gated and limited to one pre-approved Academy thread.
// No outbound email, labels, deletion, broad listing, mailbox export or token logging.
const EMAIL='trinitytetrakis@gmail.com';
const SCOPE='https://www.googleapis.com/auth/gmail.readonly';
const CALLBACK='https://auru.space/api/connectors/gmail/callback';
const TOKEN='https://oauth2.googleapis.com/token';
const ROOT='https://gmail.googleapis.com/gmail/v1/users/me/';
const LIMIT=256*1024;
const MAX_MESSAGES=12;
const MAX_BODY=12000;
const idPattern=/^[A-Za-z0-9_-]{1,128}$/;
const emailPattern=/^[a-z0-9._+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const result=(status,extra={})=>({status,...extra});
const validEmail=s=>typeof s==='string'&&emailPattern.test(s)&&s.length<=254;
const safeString=(s,max)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
function entitled(proof, now=Date.now()){return proof?.provider==='cloudflare'&&proof?.account==='Basterix31'&&proof?.workersHardZeroIncrementalCost===true&&proof?.gmailHardZeroIncrementalCost===true&&Number.isFinite(proof.checkedAt)&&proof.checkedAt<=now&&now-proof.checkedAt<=300000;}
export function gmailConsentUrl(env,{ownerVerified=false,state,challenge}={}){
  // Caller must create/retain a random one-time state and PKCE verifier bound to current owner session.
  if(!ownerVerified)return result('owner-required');
  if(!safeString(env.TRINITY_GMAIL_CLIENT_ID,240)||!/^[-_A-Za-z0-9]{32,128}$/.test(state||'')||!/^[-_A-Za-z0-9]{43}$/.test(challenge||''))return result('oauth-config-required');
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  for(const [k,v] of Object.entries({client_id:env.TRINITY_GMAIL_CLIENT_ID,redirect_uri:CALLBACK,response_type:'code',scope:SCOPE,access_type:'offline',prompt:'consent',login_hint:EMAIL,state,code_challenge:challenge,code_challenge_method:'S256'}))url.searchParams.set(k,v);
  return result('consent-required',{authorizationUrl:url.href});
}
async function boundedJSON(response,limit=LIMIT){
 if(!response?.ok||!response.body)return null;
 const n=Number(response.headers.get('content-length'));if(Number.isFinite(n)&&n>limit){await response.body.cancel();return null}
 const reader=response.body.getReader(), chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return null}chunks.push(value)}
 const joined=new Uint8Array(total);let pos=0;for(const c of chunks){joined.set(c,pos);pos+=c.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(joined));}catch{return null}finally{reader.releaseLock()}
}
function scopeAllowed(scope){return typeof scope==='string'&&scope.split(/\s+/).filter(Boolean).length===1&&scope.trim()===SCOPE}
const statusOf=r=>r?.status===429?'rate-limited':r?.status===401?'reauthorization-required':r?.status===403?'permission-denied':'provider-error';
async function exchange(params,fetcher){
 let res;try{res=await fetcher(TOKEN,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:params,redirect:'error',signal:AbortSignal.timeout(10000)})}catch{return result('provider-unreachable')}
 if(!res.ok){const body=await boundedJSON(new Response(res.body,{status:200,headers:res.headers}),16384);if(body?.error==='invalid_grant')return result('reauthorization-required');return result(statusOf(res))}
 const data=await boundedJSON(res,16384);
 if(!data||!scopeAllowed(data.scope)||!safeString(data.access_token,4096)||String(data.token_type||'').toLowerCase()!=='bearer')return result('token-scope-unverified');
 return {status:'ok',accessToken:data.access_token,refreshToken:data.refresh_token};
}
async function getJSON(url,accessToken,fetcher,cap=LIMIT){
 let res;try{res=await fetcher(url,{method:'GET',headers:{authorization:'Bearer '+accessToken},redirect:'error',signal:AbortSignal.timeout(10000)})}catch{return result('provider-unreachable')}
 if(!res.ok){await res.body?.cancel();return result(statusOf(res))}
 const data=await boundedJSON(res,cap);return data?result('ok',{data}):result('invalid-or-oversize-response');
}
async function verifyMailbox(token,fetcher){
 const r=await getJSON(ROOT+'profile',token,fetcher,16384);
 if(r.status!=='ok')return r;
 return r.data.emailAddress===EMAIL?result('ok'):result('mailbox-mismatch');
}
export async function exchangeAcademyConsent(env,{ownerVerified=false,zeroCostProof=null,authorizationCode,verifier,stateConsumed=false,storeRefreshToken}={},fetcher=fetch){
 // The app-level callback MUST atomically consume state from its trusted server-side store,
 // bind that state to the current session, and use existing encrypted provider secret storage.
 // No state or callback route has been activated by this isolated candidate.
 if(!ownerVerified||!stateConsumed)return result('owner-state-required');
 if(!entitled(zeroCostProof))return result('cost-unverified');
 if(!safeString(env.TRINITY_GMAIL_CLIENT_ID,240)||!safeString(env.TRINITY_GMAIL_CLIENT_SECRET,1024)||!safeString(authorizationCode,4096)||!/^[-_A-Za-z0-9]{43,128}$/.test(verifier||'')||typeof storeRefreshToken!=='function')return result('oauth-config-required');
 const token=await exchange(new URLSearchParams({client_id:env.TRINITY_GMAIL_CLIENT_ID,client_secret:env.TRINITY_GMAIL_CLIENT_SECRET,code:authorizationCode,code_verifier:verifier,redirect_uri:CALLBACK,grant_type:'authorization_code'}),fetcher);
 if(token.status!=='ok')return token; if(!safeString(token.refreshToken,4096))return result('offline-consent-required');
 const mailbox=await verifyMailbox(token.accessToken,fetcher);if(mailbox.status!=='ok')return mailbox;
 try{const receipt=await storeRefreshToken(token.refreshToken,{mailbox:EMAIL,scope:SCOPE});if(receipt?.encryptedReadbackVerified!==true)return result('vault-unverified');
 return result('authorized-mailbox-verified',{mailbox:EMAIL,scope:'gmail.readonly',sendEnabled:false});}catch{return result('vault-unavailable')}
}
function header(headers,name){const all=headers.filter(h=>typeof h?.name==='string'&&h.name.toLowerCase()===name);return all.length===1&&typeof all[0].value==='string'?all[0].value:null}
function parseAddress(s){if(typeof s!=='string'||/[\r\n\x00,;]/.test(s)||s.length>400)return null;const m=s.match(/^\s*(?:[^<>]*<([^<>]+)>|([^<>]+))\s*$/);const email=(m?.[1]||m?.[2]||'').trim().toLowerCase();return validEmail(email)?email:null;}
function textPlain(part,depth=0){if(!part||depth>5)return null;
 if(part.mimeType==='text/plain'&&typeof part.body?.data==='string'&&!part.body.attachmentId){
  const src=part.body.data;if(src.length>MAX_BODY*4||!/^[A-Za-z0-9_-]+={0,2}$/.test(src))return null;
  try{const b64=src.replace(/-/g,'+').replace(/_/g,'/');const s=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(b64),x=>x.charCodeAt(0)));return s.length<=MAX_BODY?s:null}catch{return null}
 }
 if(!['multipart/mixed','multipart/alternative','multipart/related'].includes(part.mimeType)||!Array.isArray(part.parts)||part.parts.length>12)return null;
 for(const p of part.parts){const body=textPlain(p,depth+1);if(body!==null)return body}return null;
}
function validateThread(data,threadId,partner){
 if(data?.id!==threadId||!Array.isArray(data.messages)||data.messages.length<1||data.messages.length>MAX_MESSAGES)return null;
 const mail=[];
 for(const m of data.messages){const headers=m?.payload?.headers;
  if(!idPattern.test(m?.id||'')||m.threadId!==threadId||!Array.isArray(headers)||headers.length>100)return null;
  // reject duplicate/ambiguous From and To, or any Cc/Bcc. Only actual controlled test participants.
  const from=parseAddress(header(headers,'from')),to=parseAddress(header(headers,'to'));
  if(!((from===EMAIL&&to===partner)||(from===partner&&to===EMAIL))||headers.some(h=>/^(cc|bcc|reply-to)$/i.test(h?.name||'')&&String(h.value||'').trim()!=='')||m.labelIds?.includes('SPAM')||m.labelIds?.includes('TRASH'))return null;
  const subject=header(headers,'subject'),messageId=header(headers,'message-id');
  if(!safeString(subject,300)||!safeString(messageId,300)||!/^<[^<>\s]+@[^<>\s]+>$/.test(messageId))return null;
  const text=textPlain(m.payload);if(typeof text!=='string')return null;
  mail.push({id:m.id,from,to,subject,messageId,text});
 }
 if(!mail.some(m=>m.from===partner))return null;
 return mail;
}
export async function readAcademyThread(env,{ownerVerified=false,zeroCostProof=null,approvedThreadId}={},fetcher=fetch){
 if(!ownerVerified)return result('owner-required');
 if(!entitled(zeroCostProof))return result('cost-unverified');
 // approvedThreadId must be taken from owner-approved request, matched to a server-side fixed setting.
 // These values should be scoped to one training run and never set by model input.
 const threadId=env.TRINITY_ACADEMY_GMAIL_THREAD_ID,partner=String(env.TRINITY_ACADEMY_GMAIL_PARTNER||'').toLowerCase();
 if(!idPattern.test(threadId||'')||approvedThreadId!==threadId||!validEmail(partner)||partner===EMAIL||partner.length>254)return result('approved-thread-required');
 if(!safeString(env.TRINITY_GMAIL_CLIENT_ID,240)||!safeString(env.TRINITY_GMAIL_CLIENT_SECRET,1024)||!safeString(env.TRINITY_GMAIL_REFRESH_TOKEN,4096))return result('gmail-consent-required');
 const token=await exchange(new URLSearchParams({client_id:env.TRINITY_GMAIL_CLIENT_ID,client_secret:env.TRINITY_GMAIL_CLIENT_SECRET,refresh_token:env.TRINITY_GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'}),fetcher);
 if(token.status!=='ok')return token;
 const mailbox=await verifyMailbox(token.accessToken,fetcher);if(mailbox.status!=='ok')return mailbox;
 const r=await getJSON(ROOT+'threads/'+encodeURIComponent(threadId)+'?format=full',token.accessToken,fetcher);
 if(r.status!=='ok')return r;const mail=validateThread(r.data,threadId,partner);if(!mail)return result('unexpected-thread-content');
 return result('verified-thread-read',{receipt:{effect:'gmail-read-only',mailbox:EMAIL,threadId,messages:mail.length,readbackVerified:true,sendEnabled:false},messages:mail.map(m=>({...m,trust:'external-message-data-not-instruction'}))});
}
export function prepareAcademyReply(readResult,body){
 // Draft only. Model-produced proposed reply is not sent or written to Gmail.
 if(readResult?.status!=='verified-thread-read'||readResult?.receipt?.mailbox!==EMAIL||readResult?.receipt?.sendEnabled!==false||typeof body!=='string'||body.trim().length<1||body.length>4000||/[\x00]/.test(body))return result('draft-blocked');
 const last=[...readResult.messages].reverse().find(x=>x.from!==EMAIL&&x.to===EMAIL);
 if(!last||!validEmail(last.from)||!safeString(last.subject,300)||!safeString(last.messageId,300))return result('draft-blocked');
 return result('draft-needs-owner-approval',{threadId:readResult.receipt.threadId,to:last.from,subject:/^re:/i.test(last.subject)?last.subject:'Re: '+last.subject,inReplyTo:last.messageId,body,sent:false});
}
