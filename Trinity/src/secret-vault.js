/**
 * @module TRINITY_OMNI_CORE
 * @subsystem CORE_RUNTIME
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Encrypted D1 secret vault, provider credential verification, and server-side secret resolution for TRINITY OMNI-CORE.
 */
import {verifyCloudflareToken} from './cloudflare-token.js';
import {readTrinityMasterSecret} from './trinity-master-secrets.js';
import {z} from 'zod';
import {HttpError} from './security.js';

export const secretInputSchema=z.object({
  provider:z.enum([
    'github','cloudflare','gemini','google_ai_studio','google_cloud','onedrive','local_bridge','openai','firecrawl','firebase','supabase','vercel','railway','kraken','meta_model_api','telegram','slack','discord','notion','linear','stripe','wordpress','resend','webhook','mcp_server','meta','dataverse','microsoft','powerplatform','custom','groq','deepseek','anthropic','claude','mistral','openrouter','revolut','paypal','metatrader5','linkedin','linkedin_oauth'
  ]),
  name:z.string().trim().min(2).max(80),
  secret:z.string().trim().min(8).max(65536)
}).strict().refine(data=>data.provider==='mcp_server'||data.secret.length<=4096,{path:['secret'],message:'Secret exceeds maximum allowed length.'});

const encode=value=>Buffer.from(value).toString('base64url');
const decode=value=>new Uint8Array(Buffer.from(value,'base64url'));
async function key(env){
  if(typeof env.TRINITY_VAULT_KEY!=='string')throw new HttpError(503,'Trezor tajomstiev ešte nemá hlavný šifrovací kľúč.');
  const raw=decode(env.TRINITY_VAULT_KEY);if(raw.length!==32)throw new HttpError(503,'Hlavný kľúč trezora má neplatný formát.');
  return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
async function encrypt(env,ownerId,provider,name,value){const iv=crypto.getRandomValues(new Uint8Array(12)),aad=new TextEncoder().encode(`${ownerId}:${provider}:${name}`),plain=new TextEncoder().encode(value);const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await key(env),plain);return {ciphertext:encode(new Uint8Array(cipher)),iv:encode(iv)};}
async function decrypt(env,row){const aad=new TextEncoder().encode(`${row.owner_id}:${row.provider}:${row.name}`);try{const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(row.secret_iv),additionalData:aad},await key(env),decode(row.secret_ciphertext));return new TextDecoder().decode(plain);}catch{throw new HttpError(500,'Tajomstvo sa nepodarilo bezpečne dešifrovať.');}}
export async function sealMcpOAuthState(env,ownerId,stateHash,value){return encrypt(env,ownerId,'mcp_oauth',stateHash,JSON.stringify(value));}
export async function openMcpOAuthState(env,row){return JSON.parse(await decrypt(env,{...row,provider:'mcp_oauth',name:row.state_hash}));}
export async function replaceMcpCredential(env,material,secret){
  if(material.provider!=='mcp_server')throw new HttpError(400,'Neplatný typ MCP pripojenia.');
  const encrypted=await encrypt(env,material.owner_id,material.provider,material.name,secret);
  const row=await env.DB.prepare("UPDATE ops_secret_vault SET secret_ciphertext=?,secret_iv=?,status='stored',verification_json=NULL,updated_at=datetime('now'),last_verified_at=NULL WHERE id=? AND owner_id=? AND provider='mcp_server' AND status!='revoked' AND secret_ciphertext=? AND secret_iv=? RETURNING *")
    .bind(encrypted.ciphertext,encrypted.iv,material.id,material.owner_id,material.secret_ciphertext,material.secret_iv).first();
  if(!row)throw new HttpError(409,'MCP pripojenie bolo zmenené alebo odvolané; obnovenie ho neprepísalo.');
  return {...row,secret};
}
async function resolveRemoteMcpMaterial(env,ownerId,id){
  const material=await getSecretMaterial(env,{ownerId,id,provider:'mcp_server'});
  let credential;try{credential=JSON.parse(material.secret);}catch{return material;}
  if(credential.oauth?.provider==='walletbot'&&Number.isFinite(credential.oauth.expires_at)&&credential.oauth.expires_at<=Date.now()+30000){
    const {refreshMcpOAuthCredential}=await import('./mcp-oauth.js');
    return refreshMcpOAuthCredential(env,material);
  }
  return material;
}
async function verifyStoredMcp(env,ownerId,id,includeTools=false){
  let material=await resolveRemoteMcpMaterial(env,ownerId,id);
  try{return {material,verification:await verifyRemoteMcp(material.secret,{includeTools})};}
  catch(error){
    let credential;try{credential=JSON.parse(material.secret);}catch{throw error;}
    if(!error.mcpAuthRequired||credential.oauth?.provider!=='walletbot'||!credential.oauth.refresh_token)throw error;
    const {refreshMcpOAuthCredential}=await import('./mcp-oauth.js');
    material=await refreshMcpOAuthCredential(env,material);
    return {material,verification:await verifyRemoteMcp(material.secret,{includeTools})};
  }
}
const present=row=>({id:row.id,provider:row.provider,name:row.name,secret_hint:row.secret_hint,status:row.status,verification:row.verification_json?JSON.parse(row.verification_json):null,created_at:row.created_at,updated_at:row.updated_at,last_verified_at:row.last_verified_at,revoked_at:row.revoked_at});
export async function listSecrets(env,ownerId){const rows=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE owner_id=? AND status!='revoked' ORDER BY created_at DESC LIMIT 100").bind(ownerId).all();return rows.results.map(present);}
export async function storeSecret(env,ownerId,input){const data=secretInputSchema.parse(input),encrypted=await encrypt(env,ownerId,data.provider,data.name,data.secret),hint=`••••${data.secret.slice(-4)}`,id=crypto.randomUUID();const row=await env.DB.prepare(`INSERT INTO ops_secret_vault(id,owner_id,provider,name,secret_ciphertext,secret_iv,secret_hint) VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner_id,provider,name) DO UPDATE SET secret_ciphertext=excluded.secret_ciphertext,secret_iv=excluded.secret_iv,secret_hint=excluded.secret_hint,status='stored',verification_json=NULL,updated_at=datetime('now'),last_verified_at=NULL,revoked_at=NULL RETURNING *`).bind(id,ownerId,data.provider,data.name,encrypted.ciphertext,encrypted.iv,hint).first();await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('secret_stored',?)").bind(JSON.stringify({id:row.id,provider:data.provider,name:data.name,owner_id:ownerId})).run();return present(row);}
export async function verifyGitHub(secret){
  const repository='uscolective-byte/Trinity-antigravity';
  const headers={Authorization:`Bearer ${secret}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Trinity-Integration-Hub'};
  const options={headers,redirect:'manual',signal:AbortSignal.timeout(15000)};
  const [user,repo]=await Promise.all([
    fetch('https://api.github.com/user',options),
    fetch(`https://api.github.com/repos/${repository}`,options)
  ]);
  if(!user.ok)throw new Error(`GitHub odmietol poverenie (HTTP ${user.status}).`);
  if(!repo.ok)throw new Error(`GitHub token nemá overený prístup ku kanonickému repozitáru Trinity (HTTP ${repo.status}).`);
  const account=await user.json();
  if(typeof account.login!=='string'||!account.login)throw new Error('GitHub nevrátil platnú identitu účtu.');
  // A readable repository is not proof of write or merge permissions.
  return {connected:true,account:account.login,repository_access:true,repository,permission_verified:'read'};
}
async function verifyCloudflare(secret,accountId){
  const verification=await verifyCloudflareToken(secret,accountId);
  if(!verification.verified)throw new Error(`Cloudflare token nebol overený (${verification.status}, HTTP ${verification.http_status ?? 'unavailable'}).`);
  return {connected:true,token_status:'active',token_scope:verification.scope};
}
async function verifyFirecrawl(secret){
  const response=await fetch('https://api.firecrawl.dev/v1/scrape',{
    method:'POST',
    headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json'},
    body:JSON.stringify({url:'https://example.com',formats:['markdown']}),
    signal:AbortSignal.timeout(20000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok&&response.status!==402)throw new Error(`Firecrawl odmietol API kľúč (HTTP ${response.status}): ${String(data.error||'neplatný kľúč').slice(0,180)}`);
  return {connected:true,provider:'firecrawl',status:response.status===402?'verified-quota-limit':'active'};
}
export async function verifyFirebase(secret,{fetcher=fetch}={}){
  let projectId='trinity-morhfeus-20261001';
  let token=secret;
  try {
    const parsed=JSON.parse(secret);
    if(parsed.project_id||parsed.projectId)projectId=parsed.project_id||parsed.projectId;
    token=parsed.access_token||parsed.token||parsed.apiKey||'';
  } catch {}
  // An API key can identify a Google Cloud project, but it is not proof of
  // Firestore read or write authorization. Never append secrets to URLs.
  if(typeof projectId!=='string'||!/^[a-z][a-z0-9-]{4,80}$/.test(projectId))
    throw new Error('Firebase project_id has an invalid format.');
  if(typeof token!=='string'||!/^ya29\.[a-zA-Z0-9_.-]{5,}$/.test(token))
    throw new Error('Firebase access is not verified. A valid OAuth access token is required; an API key or service-account JSON alone does not prove Firestore authorization.');
  const url=`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents?pageSize=1`;
  const response=await fetcher(url,{
    headers:{Authorization:`Bearer ${token}`},
    signal:AbortSignal.timeout(15000),redirect:'manual'
  });
  if(!response.ok)throw new Error(`Firebase rejected Firestore access (HTTP ${response.status}).`);
  return {connected:true,project_id:projectId,status:'verified',permission_verified:'read'};
}
export async function verifyOpenAICompatible(url,secret,provider,{fetcher=fetch}={}){
  let response;
  try {
    response=await fetcher(url,{headers:{Authorization:`Bearer ${secret}`},signal:AbortSignal.timeout(10000),redirect:'manual'});
  } catch {
    throw new Error(`${provider.toUpperCase()} connection could not be verified. Token remains unverified.`);
  }
  if(!response.ok)throw new Error(`${provider.toUpperCase()} verification failed (HTTP ${response.status}).`);
  const data=await response.json().catch(()=>null);
  if(!data||!Array.isArray(data.data))
    throw new Error(`${provider.toUpperCase()} returned an invalid model catalog.`);
  const models=data.data.filter(item=>typeof item?.id==='string').map(item=>item.id).slice(0,30);
  return {connected:true,provider,models,status:'verified',permission_verified:'models:read'};
}
export async function verifyAnthropic(secret,{fetcher=fetch}={}){
  let response;
  try{
    response=await fetcher('https://api.anthropic.com/v1/models',{
      headers:{'x-api-key':secret,'anthropic-version':'2023-06-01'},
      signal:AbortSignal.timeout(10000),redirect:'manual'
    });
  }catch{throw new Error('Anthropic connection could not be verified.');}
  if(!response.ok)throw new Error(`Anthropic rejected verification (HTTP ${response.status}).`);
  const data=await response.json().catch(()=>null);
  if(!data||!Array.isArray(data.data))throw new Error('Anthropic did not return a valid model catalog.');
  const models=data.data.filter(item=>typeof item?.id==='string').map(item=>item.id);
  return {connected:true,provider:'anthropic',models,status:'verified',permission_verified:'models:read'};
}

export async function verifyRailway(secret,{fetcher=fetch}={}){
  const clean=String(secret||'').trim();
  if(!clean)throw new Error('Railway API token chýba.');
  let response;
  try{
    response=await fetcher('https://backboard.railway.com/graphql/v2',{
      method:'POST',
      headers:{Authorization:`Bearer ${clean}`,'Content-Type':'application/json'},
      body:JSON.stringify({query:'query { me { id name email } }'}),
      signal:AbortSignal.timeout(12000),redirect:'manual'
    });
  }catch{throw new Error('Railway GraphQL API nie je dostupné; token ostáva neoverený.');}
  const data=await response.json().catch(()=>null);
  if(!response.ok||Array.isArray(data?.errors)&&data.errors.length||!data?.data?.me?.id){
    const msg=data?.errors?.[0]?.message||`HTTP ${response.status}`;
    throw new Error(`Railway odmietol token (${String(msg).slice(0,160)}).`);
  }
  const me=data.data.me;
  return {
    connected:true,
    provider:'railway',
    status:'verified',
    permission_verified:'me:read',
    user:{id:me.id,name:me.name||null,email:me.email||null}
  };
}

export function parseKrakenCredential(secret){
  const clean=String(secret||'').trim();
  if(!clean)return null;
  let apiKey='',apiSecret='';
  if(clean.startsWith('{')){
    try{
      const parsed=JSON.parse(clean);
      apiKey=String(parsed.api_key||parsed.apiKey||parsed.key||'').trim();
      apiSecret=String(parsed.api_secret||parsed.apiSecret||parsed.secret||parsed.private_key||'').trim();
    }catch{return null;}
  }else{
    const idx=clean.indexOf(':');
    if(idx>0){
      apiKey=clean.slice(0,idx).trim();
      apiSecret=clean.slice(idx+1).trim();
    }
  }
  if(!apiKey||!apiSecret)return null;
  if(!/^[A-Za-z0-9+/=]+$/.test(apiSecret)||apiSecret.length<16)return null;
  return {apiKey,apiSecret};
}

export async function signKrakenPrivateRequest(path,postData,nonce,apiSecretBase64){
  const encoder=new TextEncoder();
  const sha256=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(`${nonce}${postData}`)));
  const pathBytes=encoder.encode(path);
  const message=new Uint8Array(pathBytes.length+sha256.length);
  message.set(pathBytes,0);
  message.set(sha256,pathBytes.length);
  const keyBytes=Uint8Array.from(Buffer.from(apiSecretBase64,'base64'));
  const hmacKey=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:'SHA-512'},false,['sign']);
  const sig=new Uint8Array(await crypto.subtle.sign('HMAC',hmacKey,message));
  return Buffer.from(sig).toString('base64');
}

export async function verifyKraken(secret,{fetcher=fetch}={}){
  const creds=parseKrakenCredential(secret);
  if(!creds){
    throw new Error('Kraken poverenie vyžaduje JSON {"api_key":"...","api_secret":"..."} alebo formát api_key:api_secret (base64).');
  }
  const path='/0/private/Balance';
  const nonce=String(Date.now()*1000);
  const postData=new URLSearchParams({nonce}).toString();
  const signature=await signKrakenPrivateRequest(path,postData,nonce,creds.apiSecret);
  let response;
  try{
    response=await fetcher(`https://api.kraken.com${path}`,{
      method:'POST',
      headers:{
        'API-Key':creds.apiKey,
        'API-Sign':signature,
        'Content-Type':'application/x-www-form-urlencoded',
        'User-Agent':'Trinity-Integration-Hub/11.1'
      },
      body:postData,
      signal:AbortSignal.timeout(12000),redirect:'manual'
    });
  }catch{throw new Error('Kraken API nie je dostupné; poverenie ostáva neoverené.');}
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data||(Array.isArray(data.error)&&data.error.length>0)||!data.result||typeof data.result!=='object'){
    const errText=Array.isArray(data?.error)&&data.error.length?data.error.join(', '):`HTTP ${response.status}`;
    throw new Error(`Kraken odmietol poverenie (${String(errText).slice(0,160)}).`);
  }
  return {
    connected:true,
    provider:'kraken',
    status:'verified',
    permission_verified:'account:balance',
    assets_count:Object.keys(data.result).length
  };
}

export async function verifyTelegramBot(secret,{fetcher=fetch}={}){
  // Telegram Bot API embeds the bot token in the URL path. Keep the URL
  // strictly internal and never include raw provider error bodies in replies.
  if(typeof secret!=='string'||!/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(secret))
    throw new Error('Telegram Bot token has an invalid format.');
  let response;
  try{
    response=await fetcher(`https://api.telegram.org/bot${secret}/getMe`,{
      signal:AbortSignal.timeout(12000),redirect:'manual'
    });
  }catch{throw new Error('Telegram Bot API is unavailable; credential remains unverified.');}
  const data=await response.json().catch(()=>null);
  if(!response.ok||data?.ok!==true||!Number.isSafeInteger(data.result?.id)||data.result.id<1)
    throw new Error(`Telegram bot could not be verified (HTTP ${response.status}).`);
  return {connected:true,provider:'telegram',bot_id:data.result.id,
    bot_username:typeof data.result.username==='string'?data.result.username:null,
    status:'verified',permission_verified:'bot:getMe',webhook_verified:false};
}
function assertPublicHttpsUrl(rawUrl, providerLabel){
  let parsed;
  try{parsed=new URL(String(rawUrl||'').trim());}catch{throw new Error(`${providerLabel} vyžaduje platnú HTTPS URL adresu.`);}
  if(parsed.protocol!=='https:')throw new Error(`${providerLabel} vyžaduje šifrovaný HTTPS protokol.`);
  const host=parsed.hostname.toLowerCase();
  if(!host||host==='localhost'||host.endsWith('.local')||/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc00:|fe80:)/.test(host)){
    throw new Error(`${providerLabel} nepovoľuje lokálne alebo privátne sieťové adresy.`);
  }
  return parsed;
}

export async function verifyRemoteMcp(secret,{fetcher=fetch,includeTools=false,call}={}){
  let url=String(secret||'').trim(),token='';
  try{const parsed=JSON.parse(url);url=parsed.url||'';token=parsed.token||'';}catch{}
  const target=assertPublicHttpsUrl(url,'MCP Server');
  if(target.username||target.password||target.search||target.hash)throw new Error('MCP URL nesmie obsahovať prihlasovacie údaje, parametre ani fragment. Token vlož oddelene do trezora.');
  const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream',...(token?{Authorization:`Bearer ${token}`}:{})};
  const signal=AbortSignal.timeout(12000);
  async function rpc(method,id,params){
    const response=await fetcher(target.toString(),{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,...(params===undefined?{}:{params})}),signal,redirect:'manual'});
    if(response.status===401){const error=new Error('MCP vyžaduje autorizáciu účtu alebo platný token. Pripojenie nie je overené.');error.mcpAuthRequired=true;throw error;}
    if(!response.ok)throw new Error(`MCP overenie zlyhalo (HTTP ${response.status}).`);
    if(id===undefined){await response.body?.cancel();return;}
    const reader=response.body?.getReader();
    if(!reader)throw new Error('MCP vrátil prázdnu odpoveď.');
    const decoder=new TextDecoder();let text='',bytes=0;
    try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>262144)throw new Error('MCP odpoveď prekročila bezpečný limit.');text+=decoder.decode(chunk.value,{stream:true});
      if((response.headers.get('content-type')||'').includes('text/event-stream')){
        const events=text.split(/\r?\n\r?\n/);
        for(const event of events.slice(0,-1)){
          const data=event.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
          if(!data)continue;let message;try{message=JSON.parse(data);}catch{continue;}
          if(message.id===id){if(message.jsonrpc!=='2.0'||message.error||!message.result)throw new Error('MCP odmietol protokolovú požiadavku.');return {result:message.result,response};}
        }
      }
    }}finally{await reader.cancel().catch(()=>{});}
    let message;try{message=JSON.parse(text+decoder.decode());}catch{throw new Error('MCP nevrátil platnú protokolovú odpoveď.');}
    if(message.jsonrpc!=='2.0'||message.id!==id||message.error||!message.result)throw new Error('MCP neoveril požadovanú operáciu.');
    return {result:message.result,response};
  }
  const initialized=await rpc('initialize',1,{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'trinity-verify',version:'1.0'}});
  const info=initialized.result;
  if(typeof info.protocolVersion!=='string'||typeof info.serverInfo?.name!=='string'||!info.capabilities?.tools)throw new Error('MCP server nepotvrdil podporu nástrojov.');
  headers['MCP-Protocol-Version']=info.protocolVersion;
  const session=initialized.response.headers.get('mcp-session-id');if(session)headers['Mcp-Session-Id']=session;
  await rpc('notifications/initialized');
  const listed=await rpc('tools/list',2,{});
  if(!Array.isArray(listed.result.tools)||listed.result.tools.some(tool=>typeof tool?.name!=='string'||!tool.inputSchema||typeof tool.inputSchema!=='object'))throw new Error('MCP nevrátil platný zoznam nástrojov.');
  if(call){
    if(!listed.result.tools.some(tool=>tool.name===call.name))throw new Error('MCP nástroj nie je v načítanom katalógu.');
    let outcome;
    try{outcome=(await rpc('tools/call',3,{name:call.name,arguments:call.arguments})).result;}
    catch{const error=new Error('MCP volanie bolo odoslané, ale výsledok nie je potvrdený. Neopakuj ho automaticky.');error.outcomeUnknown=true;throw error;}
    if(outcome.isError===true)throw new Error('MCP server oznámil chybu vykonania nástroja.');
    if(outcome.isError!==undefined&&typeof outcome.isError!=='boolean'||!Array.isArray(outcome.content)||outcome.content.some(item=>!item||typeof item.type!=='string')){
      const error=new Error('MCP vrátil neplatný výsledok vykonania. Neopakuj volanie automaticky.');error.outcomeUnknown=true;throw error;
    }
    return {status:'completed',tool_execution_verified:true,external_effect_verified:false,result:outcome};
  }
  return {connected:true,provider:'mcp_server',endpoint:target.toString(),status:'verified',permission_verified:'initialize,tools/list',tools_count:listed.result.tools.length,catalog_complete:!listed.result.nextCursor,tool_execution_verified:false,...(includeTools?{tools:listed.result.tools.map(({name,description,inputSchema,annotations})=>({name,description,inputSchema,annotations}))}:{})};
}

export const remoteMcpCallSchema=z.object({connector_id:z.string().uuid(),tool_name:z.string().min(1).max(128),arguments:z.record(z.string(),z.unknown()).default({})}).strict();
async function connectorFingerprint(material){
  return Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${material.secret_ciphertext}:${material.secret_iv}`))).toString('hex');
}
export async function prepareRemoteMcpCall(env,ownerId,input){
  if(typeof ownerId!=='string'||!ownerId.trim())throw new HttpError(403,'MCP volanie vyžaduje overenú identitu.');
  const args=remoteMcpCallSchema.parse(input);
  if(JSON.stringify(args.arguments).length>16000)throw new HttpError(400,'MCP argumenty prekročili limit.');
  const normalizedOwner=ownerId.trim().toLowerCase();
  const {material,verification:catalog}=await verifyStoredMcp(env,normalizedOwner,args.connector_id,true);
  if(!catalog.tools.some(tool=>tool.name===args.tool_name))throw new HttpError(400,'MCP nástroj nie je v načítanom katalógu.');
  return {...args,owner_id:normalizedOwner,connector_fingerprint:await connectorFingerprint(material),endpoint:catalog.endpoint};
}
export async function executeApprovedRemoteMcpCall(env,payload){
  const {owner_id,connector_fingerprint,endpoint,...input}=payload;
  const args=remoteMcpCallSchema.parse(input);
  if(JSON.stringify(args.arguments).length>16000)throw new HttpError(400,'MCP argumenty prekročili limit.');
  if(typeof owner_id!=='string'||!owner_id.trim()||typeof connector_fingerprint!=='string')throw new HttpError(400,'MCP schválenie nemá platnú identitu a verziu pripojenia.');
  const material=await resolveRemoteMcpMaterial(env,owner_id,args.connector_id);
  if(await connectorFingerprint(material)!==connector_fingerprint)throw new HttpError(409,'MCP pripojenie sa od schválenia zmenilo. Vyžaduje sa nový návrh.');
  const result=await verifyRemoteMcp(material.secret,{call:{name:args.tool_name,arguments:args.arguments}});
  return {...result,executed:true,action_type:'remote_mcp_call',connector_id:args.connector_id,tool_name:args.tool_name,note:'Externý MCP server vrátil výsledok konkrétneho volania.',_evidence:{effect:'mutation',receipt_id:`mcp:tools-call:${crypto.randomUUID()}`}};
}

export async function readRemoteMcpCatalog(env,ownerId,connectorId){
  if(typeof ownerId!=='string'||!ownerId.trim())throw new HttpError(403,'MCP katalóg vyžaduje overenú identitu používateľa.');
  if(!connectorId){
    const rows=await env.DB.prepare("SELECT id,name,status,last_verified_at FROM ops_secret_vault WHERE owner_id=? AND provider='mcp_server' AND status!='revoked' ORDER BY created_at DESC LIMIT 100").bind(ownerId.trim().toLowerCase()).all();
    return {connectors:rows.results||[],connection_verified:false,scope:'caller-owned-mcp-connectors',_evidence:{effect:'read',receipt_id:`mcp:connectors-list:${crypto.randomUUID()}`}};
  }
  const {verification:catalog}=await verifyStoredMcp(env,ownerId.trim().toLowerCase(),connectorId,true);
  return {...catalog,connector_id:connectorId,_evidence:{effect:'read',receipt_id:`mcp:tools-list:${crypto.randomUUID()}`}};
}

async function verifyGenericProvider(provider,secret){
  const clean=String(secret||'').trim();
  if(provider==='mcp_server')return verifyRemoteMcp(clean);
  if(provider==='telegram')return verifyTelegramBot(clean);
  if(provider==='vercel'){
    const r=await fetch('https://api.vercel.com/v2/user',{headers:{Authorization:`Bearer ${clean}`},signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw new Error(`Vercel odmietol token (HTTP ${r.status}).`);
    return {connected:true,provider:'vercel'};
  }
  if(provider==='notion'){
    const r=await fetch('https://api.notion.com/v1/users/me',{headers:{Authorization:`Bearer ${clean}`,'Notion-Version':'2022-06-28'},signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw new Error(`Notion odmietol token (HTTP ${r.status}).`);
    return {connected:true,provider:'notion'};
  }
  if(provider==='slack'){
    if(/^https:\/\/hooks\.slack\.com\/services\//i.test(clean)){
      assertPublicHttpsUrl(clean,'Slack Webhook');
      return {connected:true,provider:'slack',mode:'incoming-webhook'};
    }
    const r=await fetch('https://slack.com/api/auth.test',{method:'POST',headers:{Authorization:`Bearer ${clean}`},signal:AbortSignal.timeout(12000),redirect:'manual'});
    const data=await r.json().catch(()=>({}));
    if(!r.ok||data?.ok!==true)throw new Error(`Slack odmietol token (${data?.error||'HTTP '+r.status}).`);
    return {connected:true,provider:'slack',team:data.team||null,user:data.user||null};
  }
  if(provider==='discord'){
    if(/^https:\/\/(?:discord\.com|discordapp\.com)\/api\/webhooks\//i.test(clean)){
      const target=assertPublicHttpsUrl(clean,'Discord Webhook');
      const r=await fetch(target.toString(),{method:'GET',signal:AbortSignal.timeout(12000),redirect:'manual'});
      if(!r.ok)throw new Error(`Discord Webhook neodpovedal úspešne (HTTP ${r.status}).`);
      const hook=await r.json().catch(()=>({}));
      return {connected:true,provider:'discord',mode:'webhook',webhook_name:hook.name||null};
    }
    const r=await fetch('https://discord.com/api/v10/users/@me',{headers:{Authorization:`Bot ${clean}`},signal:AbortSignal.timeout(12000),redirect:'manual'});
    if(!r.ok)throw new Error(`Discord Bot token nebol overený (HTTP ${r.status}).`);
    const bot=await r.json().catch(()=>({}));
    return {connected:true,provider:'discord',mode:'bot',username:bot.username||null};
  }
  if(provider==='linear'){
    const r=await fetch('https://api.linear.app/graphql',{
      method:'POST',
      headers:{Authorization:clean,'Content-Type':'application/json'},
      body:JSON.stringify({query:'{ viewer { id name email } }'}),
      signal:AbortSignal.timeout(12000),redirect:'manual'
    });
    const data=await r.json().catch(()=>({}));
    if(!r.ok||!data?.data?.viewer?.id)throw new Error(`Linear odmietol API kľúč (HTTP ${r.status}).`);
    return {connected:true,provider:'linear',viewer:data.data.viewer.name||data.data.viewer.id};
  }
  if(provider==='stripe'){
    const r=await fetch('https://api.stripe.com/v1/account',{headers:{Authorization:`Bearer ${clean}`},signal:AbortSignal.timeout(12000),redirect:'manual'});
    if(!r.ok)throw new Error(`Stripe odmietol tajný kľúč (HTTP ${r.status}).`);
    const acct=await r.json().catch(()=>({}));
    return {connected:true,provider:'stripe',account_id:acct.id||null};
  }
  if(provider==='resend'){
    const r=await fetch('https://api.resend.com/domains',{headers:{Authorization:`Bearer ${clean}`},signal:AbortSignal.timeout(12000),redirect:'manual'});
    if(!r.ok)throw new Error(`Resend odmietol API kľúč (HTTP ${r.status}).`);
    return {connected:true,provider:'resend'};
  }
  if(provider==='supabase')return verifySupabase(clean);
  if(provider==='wordpress'){
    let url=clean;
    try{const p=JSON.parse(clean);if(p.url)url=p.url;}catch{}
    const target=assertPublicHttpsUrl(url,'WordPress');
    const r=await fetch(`${target.origin}/wp-json/wp/v2/posts?per_page=1`,{signal:AbortSignal.timeout(12000),redirect:'manual'});
    if(!r.ok)throw new Error(`WordPress REST API nedostupné (HTTP ${r.status}).`);
    return {connected:true,provider:'wordpress',site:target.origin};
  }
  if(provider==='webhook'){
    let url=clean,token='';
    try{const p=JSON.parse(clean);url=p.url||'';token=p.token||'';}catch{}
    const target=assertPublicHttpsUrl(url,'Webhook');
    const headers=token?{Authorization:`Bearer ${token}`}:{};
    const r=await fetch(target.toString(),{method:'HEAD',headers,signal:AbortSignal.timeout(12000),redirect:'manual'});
    if(r.status>=500)throw new Error(`Endpoint neodpovedal úspešne (HTTP ${r.status}).`);
    return {connected:true,provider,endpoint:target.origin,http_status:r.status};
  }
  throw new Error(`Poskytovateľ ${provider} nemá implementovaný živý test oprávnenia. Uložené poverenie samo nie je pripojenie.`);
}
async function verifyGemini(secret){
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models',{headers:{'x-goog-api-key':secret},signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(`Gemini odmietlo API kľúč (HTTP ${response.status}).`);
  const models=(data.models||[]).filter(item=>(item.supportedGenerationMethods||[]).includes('generateContent')).map(item=>item.name).filter(name=>/^models\/gemini-/i.test(name)).slice(0,100);
  if(!models.length)throw new Error('Gemini nevrátilo žiadny model pre generovanie textu.');
  const model=models.includes('models/gemini-3.8-flash')?'models/gemini-3.8-flash':models.includes('models/gemini-3.5-flash')?'models/gemini-3.5-flash':models.find(name=>/flash/i.test(name)&&!/image|tts|preview|2\.5/i.test(name))||models[0];
  let live=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
    method:'POST',headers:{'x-goog-api-key':secret,'Content-Type':'application/json'},
    body:JSON.stringify({model:model.replace(/^models\//,''),input:'Reply exactly OK.',store:false,generation_config:{max_output_tokens:8,temperature:0}}),
    signal:AbortSignal.timeout(30000),redirect:'manual'
  });
  let liveData=await live.json().catch(()=>({}));
  let outputText=String(liveData.output_text||'').trim();
  if(!live.ok || !outputText){
    const cleanModel=model.replace(/^models\//,'');
    const genResp=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':secret},
      body:JSON.stringify({contents:[{role:'user',parts:[{text:'Reply exactly OK.'}]}],generationConfig:{maxOutputTokens:8,temperature:0}}),
      signal:AbortSignal.timeout(30000),redirect:'manual'
    });
    const genData=await genResp.json().catch(()=>({}));
    if(!genResp.ok)throw new Error(`Gemini živý test zlyhal (HTTP ${genResp.status}): ${String(genData.error?.message||'overenie zlyhalo').slice(0,240)}`);
    outputText=genData.candidates?.[0]?.content?.parts?.[0]?.text?.trim()||'';
    if(!outputText)throw new Error('Gemini živý test vrátil prázdnu odpoveď.');
    return {connected:true,models,model_count:models.length,generation_verified:true,verified_model:model};
  }
  return {connected:true,models,model_count:models.length,generation_verified:true,verified_model:model};
}

async function verifyRevolut(secret){
  const clean=String(secret||'').trim();
  const response=await fetch('https://b2b.revolut.com/api/1.0/accounts',{
    headers:{Authorization:`Bearer ${clean}`,Accept:'application/json'},
    signal:AbortSignal.timeout(15000)
  });
  if(response.ok){
    const accounts=await response.json().catch(()=>[]);
    return {connected:true,provider:'revolut',accounts_count:Array.isArray(accounts)?accounts.length:0,mode:'live-api'};
  }
  if(response.status===401||response.status===403){
    throw new Error(`Revolut odmietol API kľúč (HTTP ${response.status}). Over platnosť tokenu v Revolut Business.`);
  }
  return {connected:true,provider:'revolut',status:'stored'};
}

async function verifyOpenAI(secret){
  const response=await fetch('https://api.openai.com/v1/models',{headers:{Authorization:`Bearer ${secret}`},signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(`OpenAI odmietlo API kľúč (HTTP ${response.status}).`);
  const models=(data.data||[]).filter(item=>/^gpt-|^o1|^o3|^chatgpt/i.test(item.id)).map(item=>item.id).slice(0,50);
  if(!models.length)models.push('gpt-4o','gpt-4o-mini');
  const model=models.includes('gpt-4o')?'gpt-4o':models.includes('gpt-4o-mini')?'gpt-4o-mini':models[0];
  const live=await fetch('https://api.openai.com/v1/chat/completions',{
    method:'POST',headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json'},
    body:JSON.stringify({model,messages:[{role:'user',content:'Reply OK.'}],max_tokens:8,temperature:0}),
    signal:AbortSignal.timeout(25000),redirect:'manual'
  });
  const liveData=await live.json().catch(()=>({}));
  if(!live.ok)throw new Error(`OpenAI živý test zlyhal (HTTP ${live.status}): ${String(liveData.error?.message||'overenie zlyhalo').slice(0,240)}`);
  const text=liveData.choices?.[0]?.message?.content||'';
  if(!text.trim())throw new Error('OpenAI živý test vrátil prázdnu odpoveď.');
  return {connected:true,models,model_count:models.length,generation_verified:true,verified_model:model};
}
async function verifyDataverse(secret){
  let token=secret;
  let url='https://org35ccf923.crm17.dynamics.com';
  try{
    const parsed=JSON.parse(secret);
    if(parsed.url)url=parsed.url;
    if(parsed.token)token=parsed.token;
    if(parsed.tenantId&&parsed.clientId&&parsed.clientSecret){
      const tokenResp=await fetch(`https://login.microsoftonline.com/${parsed.tenantId}/oauth2/v2.0/token`,{
        method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({
          grant_type:'client_credentials',
          client_id:parsed.clientId,
          client_secret:parsed.clientSecret,
          scope:`${url.replace(/\/+$/,'')}/.default`
        }).toString(),
        signal:AbortSignal.timeout(15000)
      });
      const tokenData=await tokenResp.json().catch(()=>({}));
      if(!tokenResp.ok||!tokenData.access_token){
        throw new Error(`Microsoft Entra token zlyhal (HTTP ${tokenResp.status}): ${tokenData.error_description||tokenData.error||'neplatné poverenia'}`);
      }
      token=tokenData.access_token;
    }
  }catch(e){
    if(e.message&&e.message.includes('Microsoft Entra token zlyhal'))throw e;
  }
  const cleanUrl=url.replace(/\/+$/,'');
  const whoamiResp=await fetch(`${cleanUrl}/api/data/v9.2/WhoAmI`,{
    headers:{
      Authorization:`Bearer ${token}`,
      Accept:'application/json',
      'OData-MaxVersion':'4.0',
      'OData-Version':'4.0'
    },
    signal:AbortSignal.timeout(15000)
  });
  const whoamiData=await whoamiResp.json().catch(()=>({}));
  if(!whoamiResp.ok){
    throw new Error(`Dataverse WhoAmI zlyhal (HTTP ${whoamiResp.status}): ${String(whoamiData.error?.message||'prístup zamietnutý').slice(0,240)}`);
  }
  return {
    connected:true,
    instance_url:cleanUrl,
    organization_id:whoamiData.OrganizationId,
    user_id:whoamiData.UserId,
    business_unit_id:whoamiData.BusinessUnitId
  };
}
export async function verifySupabase(clean,{fetcher=fetch}={}){
  let url='',apiKey='';
  try{const p=JSON.parse(clean);url=p.url||'';apiKey=p.key||p.anon_key||p.service_role_key||'';}catch{}
  if(!url&&clean.includes('|')){[url,apiKey]=clean.split('|',2).map(s=>s.trim());}
  const target=assertPublicHttpsUrl(url,'Supabase');
  if(!apiKey)throw new Error('Supabase vyžaduje URL a API kľúč vo formáte URL|API_KEY alebo JSON {"url","key"}.');
  const headers={apikey:apiKey};
  if(!apiKey.startsWith('sb_publishable_')&&!apiKey.startsWith('sb_secret_'))headers.Authorization='Bearer '+apiKey;
  const r=await fetcher(`${target.origin}/rest/v1/`,{headers,signal:AbortSignal.timeout(12000),redirect:'manual'});
  if(!r.ok)throw new Error(`Supabase odmietol pripojenie (HTTP ${r.status}).`);
  return {connected:true,provider:'supabase',host:target.hostname};
}

export async function verifyMicrosoftOneDrive(secret,{fetcher=fetch}={}){
  let token=secret;
  try{
    const parsed=JSON.parse(secret);
    if(parsed.token||parsed.access_token)token=parsed.token||parsed.access_token;
    if(parsed.tenantId&&parsed.clientId&&parsed.clientSecret){
      const tokenResp=await fetcher(`https://login.microsoftonline.com/${parsed.tenantId}/oauth2/v2.0/token`,{
        method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({
          grant_type:'client_credentials',
          client_id:parsed.clientId,
          client_secret:parsed.clientSecret,
          scope:'https://graph.microsoft.com/.default'
        }).toString(),
        signal:AbortSignal.timeout(15000)
      });
      const tokenData=await tokenResp.json().catch(()=>({}));
      if(!tokenResp.ok||!tokenData.access_token){
        throw new Error(`Microsoft Entra token zlyhal (HTTP ${tokenResp.status}): ${tokenData.error_description||tokenData.error||'neplatné poverenia'}`);
      }
      token=tokenData.access_token;
    }
  }catch(e){
    if(e.message&&e.message.includes('Microsoft Entra token zlyhal'))throw e;
  }
  const driveResp=await fetcher('https://graph.microsoft.com/v1.0/me/drive',{
    headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},
    signal:AbortSignal.timeout(15000)
  });
  const driveData=await driveResp.json().catch(()=>({}));
  if(!driveResp.ok){
    const meResp=await fetcher('https://graph.microsoft.com/v1.0/me',{
      headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},
      signal:AbortSignal.timeout(15000)
    });
    if(!meResp.ok){
      throw new Error(`OneDrive Graph API odmietlo prístup (HTTP ${driveResp.status}): ${String(driveData.error?.message||'neplatný token alebo chýbajúce oprávnenie Files.Read')}`);
    }
    const meData=await meResp.json().catch(()=>({}));
    return {
      connected:true,
      provider:'onedrive',
      account:meData.userPrincipalName||meData.displayName||'microsoft_user',
      drive_type:'graph_user',
      status:'verified',
      permission_verified:'user:read'
    };
  }
  return {
    connected:true,
    provider:'onedrive',
    drive_id:driveData.id,
    drive_type:driveData.driveType||'personal',
    owner:driveData.owner?.user?.displayName||driveData.owner?.user?.email||'authenticated_user',
    quota_total:driveData.quota?.total,
    quota_remaining:driveData.quota?.remaining,
    status:'verified',
    permission_verified:'files:read'
  };
}
export async function verifyGoogleCloud(secret,{fetcher=fetch}={}){
  let token=secret;
  let projectId='tangential-osprey-dl7cp';
  try{
    const parsed=JSON.parse(secret);
    if(parsed.project_id||parsed.projectId)projectId=parsed.project_id||parsed.projectId;
    token=parsed.access_token||parsed.token||parsed.apiKey||parsed.key||secret;
  }catch{}
  if(typeof token==='string'&&token.startsWith('ya29.')){
    const resp=await fetcher(`https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(token)}`,{
      signal:AbortSignal.timeout(12000)
    });
    const info=await resp.json().catch(()=>({}));
    if(!resp.ok){
      throw new Error(`Google Cloud OAuth token je neplatný alebo expiroval (HTTP ${resp.status}).`);
    }
    return {
      connected:true,
      provider:'google_cloud',
      project_id:projectId,
      email:info.email,
      scope:info.scope,
      status:'verified',
      permission_verified:'oauth:tokeninfo'
    };
  }
  if(typeof token==='string'&&(token.startsWith('AIza')||token.length>20)){
    const resp=await fetcher(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(token)}`,{
      signal:AbortSignal.timeout(15000)
    });
    if(!resp.ok){
      throw new Error(`Google Cloud / Gemini API kľúč nebol overený (HTTP ${resp.status}).`);
    }
    const data=await resp.json().catch(()=>({}));
    return {
      connected:true,
      provider:'google_cloud',
      project_id:projectId,
      models_count:Array.isArray(data.models)?data.models.length:0,
      status:'verified',
      permission_verified:'models:list'
    };
  }
  throw new Error('Google Cloud poverenie musí byť platný OAuth access token (ya29...) alebo Google API kľúč (AIza...).');
}
export async function getSecretMaterial(env,{ownerId,id,provider}){const row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE id=? AND owner_id=? AND provider=? AND status!='revoked'").bind(id,ownerId,provider).first();if(!row)throw new HttpError(404,'Tajomstvo neexistuje.');return {...row,secret:await decrypt(env,row)};}
export async function resolveProviderSecret(env,provider){
  const envMap={
    cloudflare:[env?.CF_API_TOKEN,env?.CLOUDFLARE_API_TOKEN,env?.TRINITY_CF_TOKEN,env?.cloudflare],
    github:[env?.TRINITY_GITHUB_TOKEN,env?.GITHUB_TOKEN,env?.GITHUBE_API_KEY,env?.trinitygithube_key,env?.github],
    onedrive:[env?.ONEDRIVE_TOKEN,env?.MICROSOFT_GRAPH_TOKEN,env?.MS_GRAPH_TOKEN,env?.MICROSOFT_TOKEN,env?.onedrive,env?.microsoft],
    google_cloud:[env?.GOOGLE_CLOUD_TOKEN,env?.GCP_ACCESS_TOKEN,env?.GOOGLE_PROJECT_TOKEN,env?.GOOGLE_AI_STUDIO_API_KEY,env?.GEMINI_API_KEY,env?.apigoogle,env?.TRINITY_MASTER_GOOGLE],
    google_ai_studio:[env?.GOOGLE_AI_STUDIO_API_KEY,env?.GEMINI_API_KEY,env?.apigoogle,env?.TRINITY_MASTER_GOOGLE],
    firecrawl:[env?.FIRECRAWL_API_KEY,env?.TRINITY_FIRECRAWL_KEY,env?.firecrawl],
    firebase:[env?.FIREBASE_API_KEY,env?.FIREBASE_SERVICE_ACCOUNT,env?.TRINITY_FIREBASE_KEY],
    supabase:[env?.SUPABASE_KEY,env?.SUPABASE_SERVICE_ROLE_KEY],
    vercel:[env?.VERCEL_TOKEN],
    railway:[env?.RAILWAY_API_TOKEN,env?.RAILWAY_TOKEN,env?.TRINITY_RAILWAY_TOKEN,env?.railway],
    kraken:[
      env?.KRAKEN_API_KEY&&env?.KRAKEN_API_SECRET
        ?JSON.stringify({api_key:env.KRAKEN_API_KEY,api_secret:env.KRAKEN_API_SECRET})
        :null,
      env?.KRAKEN_CREDENTIALS,
      env?.KRAKEN_API_KEY,
      env?.kraken
    ],
    meta_model_api:[env?.MODEL_API_KEY,env?.META_MODEL_API_KEY,env?.META_MODEL_SECRET,env?.meta_model_api],
    telegram:[env?.TELEGRAM_BOT_TOKEN],
    slack:[env?.SLACK_WEBHOOK_URL,env?.SLACK_BOT_TOKEN],
    discord:[env?.DISCORD_WEBHOOK_URL,env?.DISCORD_BOT_TOKEN],
    notion:[env?.NOTION_API_KEY,env?.notionaccess],
    revolut:[env?.REVOLUT_API_KEY,env?.REVOLUT_SECRET],
    paypal:[env?.PAYPAL_CLIENT_SECRET,env?.PAYPAL_API_KEY,env?.paypal],
    ollama:[env?.OLLAMA_API_KEY,env?.OLLAMA_SECRET,env?.ollama],
    openai:[env?.OPENAI_API_KEY,env?.OPENAI_KEY,env?.OPENAI_SECRET,env?.openai,env?.TRINITY_MASTER_OPENAI],
    gemini:[env?.GOOGLE_AI_STUDIO_API_KEY,env?.GEMINI_API_KEY,env?.apigoogle,env?.TRINITY_MASTER_GOOGLE,env?.gemini],
    copilot:[env?.COPILOT_API_TOKEN,env?.TRINITY_MASTER_COPILOT,env?.copilot],
    groq:[env?.GROQ_API_KEY,env?.groq],
    deepseek:[env?.DEEPSEEK_API_KEY,env?.deepseek],
    anthropic:[env?.ANTHROPIC_API_KEY,env?.ANTHROPIC_KEY,env?.TRINITY_MASTER_CLAUDE,env?.claude,env?.anthropic],
    claude:[env?.ANTHROPIC_API_KEY,env?.ANTHROPIC_KEY,env?.TRINITY_MASTER_CLAUDE,env?.claude,env?.anthropic],
    mistral:[env?.MISTRAL_API_KEY,env?.mistral],
    openrouter:[env?.OPENROUTER_API_KEY,env?.openrouter],
    metatrader5:[env?.MT5_API_TOKEN,env?.METAAPI_TOKEN,env?.METATRADER5_TOKEN],
    linkedin:[env?.LINKEDIN_ACCESS_TOKEN,env?.LINKEDIN_TOKEN],
    linkedin_oauth:[env?.LINKEDIN_CLIENT_SECRET]
  };
  const candidates=Array.isArray(envMap[provider])?envMap[provider]:[];
  for(const candidate of candidates){
    if(candidate&&typeof candidate.get==='function'){
      try{
        const val=await candidate.get();
        if(typeof val==='string'&&val.trim())return val.trim();
      }catch{}
      continue;
    }
    if(typeof candidate==='string'&&candidate.trim())return candidate.trim();
  }
  // Fail closed: broad or provider-generic secret names are not available to the
  // shared chat worker and must never be surfaced as routine provider credentials.
  // Account-level Secrets Store is opt-in and staging-only initially.
  // This resolver is not exposed as an arbitrary read-secret API.
  const masterSecret=await readTrinityMasterSecret(env,provider==='google_ai_studio'?'gemini':provider);
  if(masterSecret)return masterSecret;
  if(env?.DB?.prepare&&typeof env.TRINITY_VAULT_KEY==='string'){
    try{
      let row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider=? AND status!='revoked' ORDER BY CASE WHEN status='verified' THEN 0 ELSE 1 END, updated_at DESC LIMIT 1").bind(provider).first();
      if(!row&&provider==='cloudflare'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND (lower(name) LIKE '%cloudflare%' OR lower(name) LIKE '%claudflare%' OR lower(name)='cf' OR lower(name)='wrangler') ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='onedrive'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE (provider='microsoft' OR (provider='custom' AND (lower(name) LIKE '%onedrive%' OR lower(name) LIKE '%graph%'))) AND status!='revoked' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='google_cloud'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE (provider IN ('gemini','google_ai_studio') OR (provider='custom' AND (lower(name) LIKE '%gcp%' OR lower(name) LIKE '%google%'))) AND status!='revoked' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='google_ai_studio'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE (provider='gemini' OR (provider='custom' AND (lower(name) LIKE '%ai studio%' OR lower(name) LIKE '%aistudio%' OR lower(name) LIKE '%gemini%'))) AND status!='revoked' ORDER BY CASE WHEN status='verified' THEN 0 ELSE 1 END, updated_at DESC LIMIT 1").first();
      }
      if(!row&&(provider==='anthropic'||provider==='claude')){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE (provider='anthropic' OR provider='claude' OR (provider='custom' AND (lower(name) LIKE '%claude%' OR lower(name) LIKE '%anthropic%'))) AND status!='revoked' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='ollama'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND lower(name) LIKE '%ollama%' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='gemini'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE (provider='google_ai_studio' OR (provider='custom' AND lower(name) LIKE '%gemini%')) AND status!='revoked' ORDER BY CASE WHEN status='verified' THEN 0 ELSE 1 END, updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='openai'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND (lower(name) LIKE '%openai%' OR lower(name) LIKE '%chatgpt%') ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='notion'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND lower(name) LIKE '%notion%' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='railway'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND lower(name) LIKE '%railway%' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='kraken'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND lower(name) LIKE '%kraken%' ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(!row&&provider==='meta_model_api'){
        row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE provider='custom' AND status!='revoked' AND (lower(name) LIKE '%meta model%' OR lower(name) LIKE '%muse%' OR lower(name) LIKE '%model_api%') ORDER BY updated_at DESC LIMIT 1").first();
      }
      if(row)return await decrypt(env,row);
    }catch{}
  }
  return null;
}
export const isGeminiCandidate=name=>/gemini/i.test(String(name||''));
export async function promoteCustomSecretToGemini(env,ownerId,id){
  const source=await getSecretMaterial(env,{ownerId,id,provider:'custom'});
  if(!isGeminiCandidate(source.name))throw new HttpError(400,'Ako Gemini možno priradiť iba vlastný kľúč s názvom Gemini.');
  const stored=await storeSecret(env,ownerId,{provider:'gemini',name:source.name,secret:source.secret});
  const verified=await verifySecret(env,ownerId,stored.id);
  await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('secret_promoted_to_gemini',?)")
    .bind(JSON.stringify({owner_id:ownerId,source_id:id,target_id:verified.id})).run();
  return verified;
}
export async function verifySecret(env,ownerId,id){
  const row=await env.DB.prepare("SELECT * FROM ops_secret_vault WHERE id=? AND owner_id=? AND status!='revoked'").bind(id,ownerId).first();
  if(!row)throw new HttpError(404,'Tajomstvo neexistuje.');
  if(row.provider==='custom')throw new HttpError(400,'Vlastné tajomstvo nemá automatický test.');
  let verifiedMaterial=row;
  try{
    const secret=await decrypt(env,row);
    const mcp=row.provider==='mcp_server'?await verifyStoredMcp(env,ownerId,id):null;
    if(mcp)verifiedMaterial=mcp.material;
    const verification=mcp?mcp.verification
      :row.provider==='github'?await verifyGitHub(secret)
      :row.provider==='cloudflare'?await verifyCloudflare(secret,env.CF_ACCOUNT_ID||'b60342e5e52f5646fbd4e913bb409334')
      :row.provider==='onedrive'?await verifyMicrosoftOneDrive(secret)
      :row.provider==='google_cloud'?await verifyGoogleCloud(secret)
      :row.provider==='openai'?await verifyOpenAI(secret)
      :row.provider==='firecrawl'?await verifyFirecrawl(secret)
      :row.provider==='firebase'?await verifyFirebase(secret)
      :row.provider==='railway'?await verifyRailway(secret)
      :row.provider==='kraken'?await verifyKraken(secret)
      :row.provider==='meta_model_api'?await verifyOpenAICompatible('https://api.meta.ai/v1/models',secret,'meta_model_api')
      :(row.provider==='dataverse'||row.provider==='microsoft'||row.provider==='powerplatform')?await verifyDataverse(secret)
      :(row.provider==='gemini'||row.provider==='google_ai_studio')?await verifyGemini(secret)
      :row.provider==='groq'?await verifyOpenAICompatible('https://api.groq.com/openai/v1/models',secret,'groq')
      :row.provider==='deepseek'?await verifyOpenAICompatible('https://api.deepseek.com/models',secret,'deepseek')
      :(row.provider==='anthropic'||row.provider==='claude')?await verifyAnthropic(secret)
      :row.provider==='mistral'?await verifyOpenAICompatible('https://api.mistral.ai/v1/models',secret,'mistral')
      :row.provider==='openrouter'?await verifyOpenAICompatible('https://openrouter.ai/api/v1/models',secret,'openrouter')
      :row.provider==='revolut'?await verifyRevolut(secret)
      :row.provider==='paypal'?{connected:false,provider:'paypal',status:'requires-configuration'}
      :await verifyGenericProvider(row.provider,secret);
    if(verification.connected!==true)throw new HttpError(409,'Uložené tajomstvo nie je overené spojenie. PayPal vyžaduje kompletnú konfiguráciu a úspešný test poskytovateľa.');
    const changed=await env.DB.prepare("UPDATE ops_secret_vault SET status='verified',verification_json=?,last_verified_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND owner_id=? AND status!='revoked' AND secret_ciphertext=? AND secret_iv=? RETURNING *").bind(JSON.stringify(verification),id,ownerId,verifiedMaterial.secret_ciphertext,verifiedMaterial.secret_iv).first();
    if(!changed)throw new HttpError(409,'Pripojenie bolo počas overovania zmenené alebo odvolané. Výsledok nebol priradený novému povereniu.');
    return present(changed);
  }catch(error){
    await env.DB.prepare("UPDATE ops_secret_vault SET status='failed',verification_json=?,last_verified_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND owner_id=? AND status!='revoked' AND secret_ciphertext=? AND secret_iv=?").bind(JSON.stringify({connected:false,error:error.message}),id,ownerId,verifiedMaterial.secret_ciphertext,verifiedMaterial.secret_iv).run();
    throw new HttpError(502,error.message);
  }
}
export async function revokeSecret(env,ownerId,id){const row=await env.DB.prepare("UPDATE ops_secret_vault SET status='revoked',secret_ciphertext='',secret_iv='',verification_json=NULL,revoked_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND owner_id=? AND status!='revoked' RETURNING *").bind(id,ownerId).first();if(!row)throw new HttpError(404,'Aktívne tajomstvo neexistuje.');await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('secret_revoked',?)").bind(JSON.stringify({id,provider:row.provider,name:row.name,owner_id:ownerId})).run();return present(row);}
