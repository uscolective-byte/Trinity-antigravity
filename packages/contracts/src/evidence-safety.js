// Treat untrusted receipt/report data as strictly bounded JSON, not instructions.
// Return a generic category only; never raw values, field names, patterns or exception text.
const patterns=[
 /sk-(?:proj-)?[A-Za-z0-9_-]{16,}/,
 /AIza[A-Za-z0-9_-]{20,}/,
 /cfut_[A-Za-z0-9_-]{12,}/,
 /(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}/,
 /xox[baprs]-[A-Za-z0-9-]{10,}/,
 /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
 /\bBearer\s+[A-Za-z0-9._~+\/-]{12,}/i,
];
const sensitiveKey=/^(?:raw_api_key|api[_-]?key|access[_-]?token|bearer[_-]?token|refresh[_-]?token|cf_secret_value|password|dpapi_blob|private[_-]?key|authorization)$/i;
export function inspectEvidence(value){
 let nodes=0,bytes=0; const seen=new Set(),enc=new TextEncoder();
 function walk(v,depth){
  if(++nodes>10000||depth>32)return 'EVIDENCE_SHAPE_INVALID';
  if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return null;
  if(typeof v==='string'){
   bytes+=enc.encode(v).length;if(bytes>1024*1024)return 'EVIDENCE_SHAPE_INVALID';
   return patterns.some(p=>p.test(v))?'SECRET_PATTERN_DETECTED':null;
  }
  if(!v||typeof v!=='object'||seen.has(v)||(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype))return 'EVIDENCE_SHAPE_INVALID';
  seen.add(v);
  for(const [k,d] of Object.entries(Object.getOwnPropertyDescriptors(v))){
   if(!d.enumerable)continue;
   bytes+=enc.encode(k).length;if(bytes>1024*1024)return 'EVIDENCE_SHAPE_INVALID';
   if(!Object.hasOwn(d,'value')||['__proto__','prototype','constructor'].includes(k))return 'EVIDENCE_SHAPE_INVALID';
   if(patterns.some(p=>p.test(k))||sensitiveKey.test(k)&&d.value!==null&&d.value!=='[REDACTED]')return 'SECRET_PATTERN_DETECTED';
   const issue=walk(d.value,depth+1);if(issue)return issue;
  }
  seen.delete(v);return null;
 }
 try{return walk(value,0);}catch{return 'EVIDENCE_SHAPE_INVALID';}
}
