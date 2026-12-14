/**
 * @module TRINITY_OMNI_CORE
 * @subsystem AUTH_AND_SECURITY_GATE
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Google OAuth 2.0 PKCE login and RS256 ID token verification for TRINITY OMNI-CORE.
 */
import {equal,hash,HttpError,isOwnerEmail,issueSession} from './security.js';

let cachedJwks=null,cachedJwksUntil=0;
const textEncoder=new TextEncoder();
const base64UrlEncode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
function base64UrlDecode(value){const normalized=value.replace(/-/g,'+').replace(/_/g,'/');const binary=atob(normalized+'='.repeat((4-normalized.length%4)%4));return Uint8Array.from(binary,char=>char.charCodeAt(0));}
function randomToken(){return base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));}
function adminEmails(env){return new Set((env.TRINITY_ADMIN_EMAILS||'').split(',').map(email=>email.trim().toLowerCase()).filter(Boolean));}
export function isGoogleAdminEmail(env,email){return adminEmails(env).has(String(email||'').trim().toLowerCase());}

export function resolveGoogleRedirectUri(request, env) {
  if (request) {
    try {
      const u = new URL(request.url);
      const host = u.hostname;
      const proto = u.protocol;
      const path = u.pathname.startsWith('/api/') ? '/api/auth/google/callback' : '/auth/google/callback';
      if (host === 'auru.dev') return `https://auru.dev${path}`;
      if (host === 'auru.space') return `https://auru.space${path}`;
      if (host === 'localhost' || host === '127.0.0.1') return `${proto}//${u.host}${path}`;
    } catch {}
  }
  return env?.GOOGLE_REDIRECT_URI || 'https://auru.space/auth/google/callback';
}

export function googleOAuthConfigured(env){
  if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.GOOGLE_REDIRECT_URI||adminEmails(env).size===0)return false;
  try{const url=new URL(env.GOOGLE_REDIRECT_URI);return url.protocol==='https:'||url.hostname==='localhost'||url.hostname==='127.0.0.1';}catch{return false;}
}
export const googleAuthRequired=env=>env.TRINITY_AUTH_MODE==='google'||env.GOOGLE_REQUIRED==='true';
const googleSubject = value => typeof value === 'string' && /^[0-9]{12,64}$/.test(value);
export function googleOwnerRecoveryEmails(env, request) {
  if (!request || new URL(request.url).origin !== 'https://auru.space') return [];
  return [...new Set(String(env.GOOGLE_OWNER_RECOVERY_EMAIL||'').split(',')
    .map(email=>email.trim().toLowerCase())
    .filter(email=>email && isOwnerEmail(env,email)))];
}
export function googleOwnerRecoveryEmail(env, request) {
  return googleOwnerRecoveryEmails(env,request)[0]||'';
}
export function googleLoginAvailable(env, request) {
  return googleAuthRequired(env)||env.GOOGLE_ENABLED==='true'||Boolean(googleOwnerRecoveryEmail(env,request));
}
export async function recoverActiveGoogleOwner(env, email, identity) {
  if (!email || identity.email!==email || !googleSubject(identity.sub) || !isOwnerEmail(env,email)) return false;
  const user=await env.DB.prepare("SELECT role,status,google_sub FROM ops_users WHERE email=?").bind(email).first();
  if (!user || user.status!=='active' || !['admin','owner'].includes(user.role)) return false;
  if (googleSubject(user.google_sub)) return user.google_sub===identity.sub;
  const result=await env.DB.prepare("UPDATE ops_users SET google_sub=?,updated_at=datetime('now') WHERE email=? AND google_sub IS ? AND status='active' AND role IN ('admin','owner')")
    .bind(identity.sub,email,user.google_sub??null).run();
  return result.meta?.changes===1;
}


async function signingKeys(force=false){
  if(!force&&cachedJwks&&cachedJwksUntil>Date.now())return cachedJwks;
  const response=await fetch('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new HttpError(502,'Google signing keys are unavailable.');
  const data=await response.json();if(!Array.isArray(data.keys))throw new HttpError(502,'Google returned an invalid key list.');
  cachedJwks=data.keys;cachedJwksUntil=Date.now()+Math.min(Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1]||3600),3600)*1000;return cachedJwks;
}

export async function verifyGoogleIdToken(token,{clientId,nonce},getKeys=signingKeys){
  if(typeof token!=='string'||token.length>16000)throw new HttpError(401,'Google ID token is invalid.');
  const parts=token.split('.');if(parts.length!==3)throw new HttpError(401,'Google ID token is invalid.');
  let header,claims;try{header=JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));claims=JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));}catch{throw new HttpError(401,'Google ID token is invalid.');}
  if(header.alg!=='RS256'||typeof header.kid!=='string')throw new HttpError(401,'Google token signature algorithm is not supported.');
  let keys=await getKeys();let jwk=keys.find(key=>key.kid===header.kid&&key.kty==='RSA');
  if(!jwk){keys=await getKeys(true);jwk=keys.find(key=>key.kid===header.kid&&key.kty==='RSA');}
  if(!jwk)throw new HttpError(401,'Google signing key was not found.');
  let valid=false;try{const publicKey=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);valid=await crypto.subtle.verify({name:'RSASSA-PKCS1-v1_5'},publicKey,base64UrlDecode(parts[2]),textEncoder.encode(`${parts[0]}.${parts[1]}`));}catch{valid=false;}
  if(!valid)throw new HttpError(401,'Google token signature is invalid.');
  const now=Math.floor(Date.now()/1000),audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
  if(!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||!audiences.includes(clientId)||(audiences.length>1&&claims.azp!==clientId)||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+60||claims.nonce!==nonce||claims.email_verified!==true||typeof claims.email!=='string'||typeof claims.sub!=='string')throw new HttpError(401,'Google account claims or email verification are invalid.');
  return {email:claims.email.trim().toLowerCase(),sub:claims.sub,name:typeof claims.name==='string'?claims.name.slice(0,160):claims.email};
}

function redirect(path,cookies=[]){const response=new Response(null,{status:303,headers:{Location:path,'Cache-Control':'no-store'}});for(const cookie of cookies)response.headers.append('Set-Cookie',cookie);return response;}
const clearStateCookie='trinity_google_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';

export async function beginGoogleLogin(env, request=null){
  if(!googleOAuthConfigured(env))throw new HttpError(503,'Google OAuth is not configured yet.');
  const state=randomToken(),nonce=randomToken(),verifier=randomToken(),challenge=base64UrlEncode(new Uint8Array(await crypto.subtle.digest('SHA-256',textEncoder.encode(verifier))));
  const now=Date.now();await env.DB.prepare('DELETE FROM ops_oauth_states WHERE expires_at<=?').bind(now).run();
  await env.DB.prepare('INSERT INTO ops_oauth_states(state_hash,nonce,code_verifier,expires_at) VALUES(?,?,?,?)').bind(await hash(state),nonce,verifier,now+10*60_000).run();
  const recovery=googleOwnerRecoveryEmails(env,request);
  const redirectUri=recovery.length?'https://auru.space/auth/google/callback':resolveGoogleRedirectUri(request,env);
  const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  for(const [key,value] of Object.entries({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirectUri,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'}))target.searchParams.set(key,value);
  if(recovery.length===1)target.searchParams.set('login_hint',recovery[0]);
  return redirect(target.toString(),[`trinity_google_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`]);
}

export async function finishGoogleLogin(request,env){
  if(!googleOAuthConfigured(env))throw new HttpError(503,'Google OAuth is not configured yet.');
  const url=new URL(request.url),state=url.searchParams.get('state'),code=url.searchParams.get('code');
  if(url.searchParams.has('error')||!state||!code)throw new HttpError(401,'Google sign-in was cancelled or is invalid.');
  const cookieState=request.headers.get('Cookie')?.match(/(?:^|;\s*)trinity_google_state=([A-Za-z0-9_-]{40,})/)?.[1];
  if(!cookieState||!await equal(state,cookieState))throw new HttpError(401,'Google sign-in session state does not match. Please try again.');
  const transaction=await env.DB.prepare('DELETE FROM ops_oauth_states WHERE state_hash=? AND expires_at>? RETURNING nonce,code_verifier').bind(await hash(state),Date.now()).first();
  if(!transaction)throw new HttpError(401,'Google sign-in session expired or was already used.');
  const recovery=googleOwnerRecoveryEmails(env,request);
  const redirectUri=recovery.length?'https://auru.space/auth/google/callback':resolveGoogleRedirectUri(request,env);
  const form=new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:redirectUri,grant_type:'authorization_code',code_verifier:transaction.code_verifier});
  const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form,signal:AbortSignal.timeout(15000)});
  if(!tokenResponse.ok)throw new HttpError(401,'Failed to verify Google authorization code.');
  const tokens=await tokenResponse.json();const identity=await verifyGoogleIdToken(tokens.id_token,{clientId:env.GOOGLE_CLIENT_ID,nonce:transaction.nonce});
  if(recovery.length){
    const email=identity.email;
    if(!recovery.includes(email)||!await recoverActiveGoogleOwner(env,email,identity))return redirect('/?auth=denied',[clearStateCookie]);
    const session=await issueSession(env,undefined,email,request),sessionCookie=session.headers.get('Set-Cookie');
    await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('google_owner_recovery',?)")
      .bind(JSON.stringify({email,at:Date.now()})).run();
    return redirect('/?auth=success',[clearStateCookie,sessionCookie]);
  }
  const isOwner=isOwnerEmail(env,identity.email),isAdmin=isOwner||isGoogleAdminEmail(env,identity.email),dbRole=isAdmin?'admin':'user',now=Date.now();
  await env.DB.prepare(`INSERT INTO ops_users(email,google_sub,display_name,role,status) VALUES(?,?,?,?,?)
    ON CONFLICT(email) DO UPDATE SET google_sub=excluded.google_sub,display_name=excluded.display_name,
    role=excluded.role,
    status=CASE WHEN excluded.role IN ('owner','admin') THEN 'active' ELSE ops_users.status END,updated_at=datetime('now')`)
    .bind(identity.email,identity.sub,identity.name,dbRole,isAdmin?'active':'pending').run();
  const user=await env.DB.prepare('SELECT role,status FROM ops_users WHERE email=?').bind(identity.email).first();
  if(!user||user.status!=='active')return redirect(user?.status==='pending'?'/?auth=pending':'/?auth=denied',[clearStateCookie]);
  const session=await issueSession(env,undefined,identity.email,request),sessionCookie=session.headers.get('Set-Cookie');
  await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('google_login',?)").bind(JSON.stringify({email:identity.email,role:user.role,at:now})).run();
  return redirect('/?auth=success',[clearStateCookie,sessionCookie]);
}
