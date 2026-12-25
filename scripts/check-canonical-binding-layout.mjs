// Read-only source metadata guard. No Cloudflare calls, resource contents, values or IDs in output.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const types={d1:['d1_databases','database_id'],kv:['kv_namespaces','id'],r2:['r2_buckets','bucket_name']};
const main={d1:{core:['DB','TRINITY_D1'],ledger:['rea'],tap:['TAP_DB'],ops:['OPS_TICKETS']},kv:{core:['Mastermind','TRINITY_KV','TRINITY_KV_PROD'],pc:['PC_STATE']},r2:{artifacts:['ARTIFACTS','TRINITY_STORAGE','R2'],tap:['TAP_ARTIFACTS'],preview:['DEV_SITE_PREVIEWS'],knowledge:['REVIEWED_KNOWLEDGE']}};
const named={...main,r2:{artifacts:main.r2.artifacts,tap:main.r2.tap,knowledge:main.r2.knowledge}};
const portal={d1:{ops:['OPS_TICKETS']},kv:{},r2:{knowledge:['REVIEWED_KNOWLEDGE']}};
const preview={d1:{ops:['OPS_TICKETS']},kv:{},r2:{preview:['DEV_SITE_PREVIEWS']}};
const asConfig=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value:null;
function profile(label,config,expected,errors){
 const ids={};const mappings={};
 for(const [type,[rowsKey,idKey]] of Object.entries(types)){
  const rows=config?.[rowsKey]??[];const groups=expected[type];const allowed=new Set(Object.values(groups).flat()); const map=new Map();
  if(!Array.isArray(rows)){errors.push(`${label}:${type}:MALFORMED_METADATA`);continue;}
  for(const row of rows){
   if(!asConfig(row)||!allowed.has(row.binding)){errors.push(`${label}:${type}:UNREVIEWED_BINDING`);continue;}
   if(map.has(row.binding)){errors.push(`${label}:${type}:DUPLICATE_ALIAS`);continue;}
   if(typeof row[idKey]!=='string'||!row[idKey].trim()){errors.push(`${label}:${type}:MISSING_IDENTITY`);continue;}
   map.set(row.binding,row[idKey]);
  }
  ids[type]={}; mappings[type]={};const used=new Set();
  for(const [role,names] of Object.entries(groups)){
   mappings[type][role]={aliases:names,metadataVerified:false};
   if(names.some(n=>!map.has(n))){errors.push(`${label}:${type}:${role}:MISSING_ALIAS`);continue;}
   const first=map.get(names[0]);
   if(names.some(n=>map.get(n)!==first)){errors.push(`${label}:${type}:${role}:ALIAS_IDENTITY_MISMATCH`);continue;}
   if(used.has(first)){errors.push(`${label}:${type}:${role}:CROSS_ROLE_COLLISION`);continue;}
   used.add(first);ids[type][role]=first;mappings[type][role].metadataVerified=true;
  }
 }
 return {ids,mappings};
}
export function inspectCanonicalBindingLayout({canonical,rootMirror,portalConfig,previewConfig}={}){
 const errors=[];const inputs=[canonical,rootMirror,portalConfig,previewConfig];
 if(inputs.some(x=>!asConfig(x))) return {status:'BLOCKED_MISSING_EVIDENCE',reason:'MISSING_CONFIG',liveVerified:false,errors:['MISSING_CONFIG']};
 const profiles={main:profile('main',canonical,main,errors),named:profile('named',canonical.env?.production,named,errors),mirror:profile('mirror',rootMirror,main,errors),mirrorNamed:profile('mirrorNamed',rootMirror.env?.production,named,errors),portal:profile('portal',portalConfig,portal,errors),preview:profile('preview',previewConfig,preview,errors)};
 const compare=(one,two,type,role,condition='equal')=>{
  const a=profiles[one].ids[type]?.[role],b=profiles[two].ids[type]?.[role];
  if(!a||!b || (condition==='equal' ? a!==b : a===b)) errors.push(`${one}:${two}:${type}:${role}:${condition==='equal'?'IDENTITY_MISMATCH':'ISOLATION_MISMATCH'}`);
 };
 for(const [type,roles] of Object.entries(main))for(const role of Object.keys(roles)){
  compare('main','mirror',type,role);if(Object.hasOwn(named[type],role)){compare('main','named',type,role);compare('named','mirrorNamed',type,role);}
 }
 compare('main','portal','d1','ops');compare('main','preview','d1','ops','different');compare('main','portal','r2','knowledge');compare('main','preview','r2','preview');
 // The preview OPS store must not match *any* protected main D1 role, even if its own OPS is distinct.
 const previewOps=profiles.preview.ids.d1?.ops;if(previewOps&&Object.values(profiles.main.ids.d1||{}).includes(previewOps))errors.push('preview:d1:PROTECTED_STORE_COLLISION');
 return {status:errors.length?'BLOCKED_MISSING_EVIDENCE':'STRUCTURAL_OK_ONLY',sourceMetadataOnly:true,liveVerified:false,errors,profiles:Object.fromEntries(Object.entries(profiles).map(([k,v])=>[k,v.mappings]))};
}
export function loadBindingLayout(directory=root){
 const load=path=>JSON.parse(readFileSync(resolve(directory,path),'utf8').replace(/^\uFEFF/,''));
 return {canonical:load('Trinity/wrangler.jsonc'),rootMirror:load('wrangler.jsonc'),portalConfig:load('Trinity/wrangler.rebuild-portal.jsonc'),previewConfig:load('Trinity/wrangler.rebuild-stage.jsonc')};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const result=inspectCanonicalBindingLayout(loadBindingLayout());console.log(JSON.stringify(result,null,2));if(result.errors.length)process.exitCode=1;}
 catch{console.log(JSON.stringify({status:'BLOCKED_MISSING_EVIDENCE',reason:'CONFIG_READ_OR_PARSE_FAILED',liveVerified:false}));process.exitCode=1;}
}
