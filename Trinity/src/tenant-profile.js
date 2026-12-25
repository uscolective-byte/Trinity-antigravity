/**
 * Additive tenant profile v1 candidate; not routed or activated by default.
 * A private server adapter must verify the OIDC assertion and bind it to a valid
 * session. Never implement verifyRequest by trusting request headers, JSON, email,
 * legacy session id, an ops key or a model claim.
 */
const encoder = new TextEncoder();
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROLES = new Set(['user','admin','owner']);
const LOCALES = new Set(['sk','en']);
export class TenantProfileError extends Error {
  constructor(status,reason){super(reason);this.name='TenantProfileError';this.status=status;this.reason=reason;}
}
const deny=(status,reason)=>{throw new TenantProfileError(status,reason);};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function issuerName(value) {
  // Google explicitly supports both issuer spellings; never generalize URL normalization.
  if(value==='accounts.google.com'||value==='https://accounts.google.com')return 'https://accounts.google.com';
  if(typeof value!=='string'||value.length>240)return null;
  try {
    const u=new URL(value);
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?value:null;
  } catch{return null;}
}
function safeText(value,max) {
  return typeof value==='string'&&value.length<=max&&!/[\x00-\x1f\x7f-\x9f]/.test(value);
}
function profile(row) {
  if(!row||row.status!=='active'||!ID.test(row.tenant_id)||!ID.test(row.user_id)||
      !ROLES.has(row.role)||!safeText(row.display_name,60)||!row.display_name.trim()||!LOCALES.has(row.locale)||!Number.isSafeInteger(row.version)||row.version<0)
    deny(403,'PROFILE_NOT_ACTIVE');
  return Object.freeze({tenant_id:row.tenant_id,user_id:row.user_id,role:row.role,
    display_name:row.display_name,locale:row.locale,version:row.version});
}
function isUnavailable(error) {
  return error instanceof TenantProfileError?error:new TenantProfileError(503,'PROFILE_STORE_UNAVAILABLE');
}
const PROFILE_SELECT = `SELECT p.tenant_id,p.user_id,p.role,p.status,p.display_name,p.locale,p.version
  FROM tenant_profile_identities_v1 i
  JOIN tenant_profiles_v1 p ON p.tenant_id=i.tenant_id AND p.user_id=i.user_id
  WHERE i.issuer=? AND i.subject_key=? AND i.status='active'`;
const UPDATE_PROFILE = `UPDATE tenant_profiles_v1 SET display_name=COALESCE(?,display_name),
  locale=COALESCE(?,locale),version=version+1,updated_at=?
  WHERE tenant_id=? AND user_id=? AND status='active' AND version=?
  AND EXISTS(SELECT 1 FROM tenant_profile_identities_v1 i
    WHERE i.issuer=? AND i.subject_key=? AND i.status='active'
    AND i.tenant_id=tenant_profiles_v1.tenant_id AND i.user_id=tenant_profiles_v1.user_id)
  RETURNING tenant_id,user_id,role,status,display_name,locale,version`;

/** Verifier is a trusted dependency; callers cannot supply their own context.
 * expectedIssuers: Map<canonical issuer, expected audience>.
 * identityKey: environment-specific stable 32+ byte secret from approved vault.
 * DB: existing D1-compatible binding. Feature gate and provisioning off by default.
 */
export function createTenantProfileService({db,verifyRequest,expectedIssuers,identityKey,
  enabled=false,allowProvision=false,clock=Date.now}={}) {
  if(enabled!==true)return Object.freeze({
    getOwn:async()=>deny(503,'PROFILE_V1_DISABLED'),
    provisionOwn:async()=>deny(503,'PROFILE_V1_DISABLED'),
    updateOwn:async()=>deny(503,'PROFILE_V1_DISABLED')
  });
  if(!db?.prepare||!db?.batch||typeof verifyRequest!=='function'||!(expectedIssuers instanceof Map)||
      expectedIssuers.size===0||!(identityKey instanceof Uint8Array)||identityKey.byteLength<32||typeof clock!=='function')
    deny(503,'PROFILE_V1_MISCONFIGURED');
  // Copy immutable configuration, don't expose signing material or provider claims.
  const allowed=new Map(expectedIssuers);
  for(const [issuer,aud] of allowed){
    if(issuerName(issuer)!==issuer||!safeText(aud,255)||!aud.trim())deny(503,'PROFILE_V1_MISCONFIGURED');
  }
  const keyPromise=crypto.subtle.importKey('raw',new Uint8Array(identityKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  async function identity(request) {
    let claim;
    try{claim=await verifyRequest(request);}catch{deny(401,'VERIFIED_IDENTITY_REQUIRED');}
    const now=clock();
    const issuer=issuerName(claim?.issuer);
    if(claim?.verified!==true||claim.method!=='OIDC_VERIFIED_SESSION'||claim.active!==true||
       issuer===null||!allowed.has(issuer)||claim.audience!==allowed.get(issuer)||
       !safeText(claim.subject,255)||claim.subject.length===0||claim.subject!==claim.subject.trim()||
       !Number.isSafeInteger(now)||!Number.isSafeInteger(claim.expires_at_ms)||claim.expires_at_ms<=now)
      deny(401,'VERIFIED_IDENTITY_REQUIRED');
    let digest;
    try{digest=await crypto.subtle.sign('HMAC',await keyPromise,encoder.encode(JSON.stringify(['tenant-profile-v1',issuer,claim.subject])));}
    catch{deny(503,'PROFILE_KEY_UNAVAILABLE');}
    return {issuer,subject_key:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')};
  }
  async function find(i) {
    try{return await db.prepare(PROFILE_SELECT).bind(i.issuer,i.subject_key).first();}
    catch(error){throw isUnavailable(error);}
  }
  async function getOwn(request) {
    const i=await identity(request);
    const row=await find(i);
    if(!row)deny(404,'PROFILE_NOT_FOUND');
    return profile(row);
  }
  async function provisionOwn(request) {
    const i=await identity(request);
    const existing=await find(i);
    if(existing)return profile(existing);
    if(allowProvision!==true)deny(403,'PROFILE_PROVISION_DISABLED');
    const tenant=crypto.randomUUID(),user=crypto.randomUUID(),now=new Date(clock()).toISOString();
    // Atomic D1 batch: duplicate subject races roll back both inserts; do not
    // attach an identity to a profile on the basis of an email, claimed role, or requested ID.
    try{
      await db.batch([
        db.prepare(`INSERT INTO tenant_profiles_v1
          (tenant_id,user_id,role,status,display_name,locale,version,created_at,updated_at)
          VALUES (?,?,'user','active','New user','en',0,?,?)`).bind(tenant,user,now,now),
        db.prepare(`INSERT INTO tenant_profile_identities_v1
          (issuer,subject_key,tenant_id,user_id,status,created_at)
          VALUES (?,?,?,?,'active',?)`).bind(i.issuer,i.subject_key,tenant,user,now)
      ]);
    }catch(error){
      // A concurrent first login may have won. Only exact verified identity lookup is accepted.
      const winner=await find(i);
      if(winner)return profile(winner);
      throw isUnavailable(error);
    }
    const created=await find(i);
    if(!created)deny(503,'PROFILE_CREATION_UNVERIFIED');
    return profile(created);
  }
  async function updateOwn(request,input) {
    const i=await identity(request);
    // No target identity, role, owner, email or tenant choice in client input.
    if(!input||typeof input!=='object'||Array.isArray(input)||
        Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).some(k=>
          typeof k!=='string'||!['display_name','locale','expected_version'].includes(k)||
          !own(Object.getOwnPropertyDescriptor(input,k)??{},'value'))||
        !own(input,'expected_version')||!Number.isSafeInteger(input.expected_version)||input.expected_version<0||
        (!own(input,'display_name')&&!own(input,'locale')))
      deny(400,'INVALID_PROFILE_PATCH');
    let name=null,locale=null;
    if(own(input,'display_name')){
      if(!safeText(input.display_name,60)||!input.display_name.trim())deny(400,'INVALID_DISPLAY_NAME');
      name=input.display_name.trim();
    }
    if(own(input,'locale')){
      if(!LOCALES.has(input.locale))deny(400,'INVALID_LOCALE');
      locale=input.locale;
    }
    const before=await find(i);
    if(!before)deny(404,'PROFILE_NOT_FOUND');
    const p=profile(before);
    let row;
    try{
      row=await db.prepare(UPDATE_PROFILE).bind(name,locale,new Date(clock()).toISOString(),
        p.tenant_id,p.user_id,input.expected_version,i.issuer,i.subject_key).first();
    }catch(error){throw isUnavailable(error);}
    if(!row)deny(409,'PROFILE_CHANGED_OR_REVOKED');
    return profile(row);
  }
  return Object.freeze({getOwn,provisionOwn,updateOwn});
}
