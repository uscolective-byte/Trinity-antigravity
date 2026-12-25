import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspectCanonicalBindingLayout,loadBindingLayout} from '../scripts/check-canonical-binding-layout.mjs';
const actual=loadBindingLayout();
const mutate=(fn)=>{const copy=structuredClone(actual);fn(copy);return inspectCanonicalBindingLayout(copy);};
const row=(c,type,alias)=>c[type].find(x=>x.binding===alias);
const blocked=(r,code)=>{assert.equal(r.status,'BLOCKED_MISSING_EVIDENCE');assert.equal(r.liveVerified,false);assert.ok(r.errors.some(e=>e.includes(code)),r.errors.join(','));};
test('current exact canonical source metadata keeps core, ledger, TAP, OPS, preview, reviewed knowledge and PC resources distinct',()=>{
 const r=inspectCanonicalBindingLayout(actual);assert.equal(r.status,'STRUCTURAL_OK_ONLY');assert.equal(r.liveVerified,false);assert.equal(r.sourceMetadataOnly,true);assert.deepEqual(r.errors,[]);
 assert.deepEqual(r.profiles.main.d1.core.aliases,['DB','TRINITY_D1']);assert.deepEqual(r.profiles.portal.d1.ops.aliases,['OPS_TICKETS']);assert.equal(r.profiles.named.r2.preview,undefined);assert.deepEqual(r.profiles.preview.r2.preview.aliases,['DEV_SITE_PREVIEWS']);
});
test('mismatched D1 legacy aliases fail closed with no identity values in output',()=>{
 const x='sensitive-test-resource-id';const r=mutate(c=>row(c.canonical,'d1_databases','TRINITY_D1').database_id=x);blocked(r,'ALIAS_IDENTITY_MISMATCH');assert.ok(!JSON.stringify(r).includes(x));
});
test('KV mismatch and conflicting artifact aliases fail closed',()=>{
 blocked(mutate(c=>row(c.canonical,'kv_namespaces','Mastermind').id='wrong-test-id'),'ALIAS_IDENTITY_MISMATCH');
 blocked(mutate(c=>row(c.canonical,'r2_buckets','R2').bucket_name='wrong-test-bucket'),'ALIAS_IDENTITY_MISMATCH');
});
test('same physical database must not become OPS through alias fallback',()=>{
 blocked(mutate(c=>row(c.canonical,'d1_databases','OPS_TICKETS').database_id=row(c.canonical,'d1_databases','DB').database_id),'CROSS_ROLE_COLLISION');
 blocked(mutate(c=>row(c.previewConfig,'d1_databases','OPS_TICKETS').database_id=row(c.canonical,'d1_databases','DB').database_id),'PROTECTED_STORE_COLLISION');
});
test('preview bucket cannot become canonical artifact or reviewed knowledge store',()=>{
 blocked(mutate(c=>row(c.canonical,'r2_buckets','DEV_SITE_PREVIEWS').bucket_name=row(c.canonical,'r2_buckets','ARTIFACTS').bucket_name),'CROSS_ROLE_COLLISION');
 blocked(mutate(c=>row(c.previewConfig,'r2_buckets','DEV_SITE_PREVIEWS').bucket_name=row(c.canonical,'r2_buckets','REVIEWED_KNOWLEDGE').bucket_name),'IDENTITY_MISMATCH');
});
test('portal and preview receive only their established scoped resources; synthetic aliases are never authorization',()=>{
 blocked(mutate(c=>c.portalConfig.d1_databases.push({binding:'DB',database_id:'untrusted'})),'UNREVIEWED_BINDING');
 blocked(mutate(c=>c.previewConfig.kv_namespaces=[{binding:'CANONICAL_KV',id:'untrusted'}]),'UNREVIEWED_BINDING');
});
test('configuration missing, duplicate alias, malformed rows and mirror drift block instead of guessing',()=>{
 blocked(inspectCanonicalBindingLayout({}),'MISSING_CONFIG');
 blocked(mutate(c=>c.canonical.d1_databases.push({...c.canonical.d1_databases[0]})),'DUPLICATE_ALIAS');
 blocked(mutate(c=>c.canonical.kv_namespaces={bad:true}),'MALFORMED_METADATA');
 blocked(mutate(c=>row(c.rootMirror,'d1_databases','OPS_TICKETS').database_id='other-test-id'),'IDENTITY_MISMATCH');
});
