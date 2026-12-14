import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { assertNoSimulatedData } from '../src/truth.js';

const engine = readFileSync(new URL('../src/engine.js',import.meta.url),'utf8');
const read = engine.slice(engine.indexOf('export function toolReceiptForOutcome'),engine.indexOf('export function unresolvedToolOutcome'));
const directReadStatusReceipt = runInNewContext(read.replaceAll('export function ','function ')+'\n directReadStatusReceipt', {assertNoSimulatedData});
const evidence={effect:'read',receipt_id:'fixture-provider-read'};
test('failed provider result cannot be marked completed by a generated receipt',()=>{
  const r=directReadStatusReceipt('github_manage',{success:false,error:'private error',_evidence:evidence});
  assert.equal(r.status,'failed'); assert.equal(r.receipt_id,undefined); assert.equal(r.error,undefined);
});
test('local Cloudflare configuration is not provider verification',()=>{
  assert.equal(directReadStatusReceipt('cloudflare_manage',{success:true,verified:false,source:'edge_bindings',_evidence:evidence}).status,'not_verified');
});
test('Cloudflare full verified response retains its existing read receipt',()=>{
  const r=directReadStatusReceipt('cloudflare_manage',{success:true,verified:true,_evidence:evidence});
  assert.equal(r.status,'completed'); assert.equal(r.receipt_id,evidence.receipt_id); assert.equal(r.effect,'read');
});
test('public GitHub read can succeed without claiming account authentication',()=>{
  assert.equal(directReadStatusReceipt('github_manage',{success:true,authenticated:false,_evidence:evidence}).status,'completed');
});
test('a configured connector catalogue read is distinct from missing evidence',()=>{
  assert.equal(directReadStatusReceipt('integration_status',{integrations:[],_evidence:evidence}).status,'completed');
  assert.equal(directReadStatusReceipt('integration_status',{total:1,_evidence:evidence}).status,'not_verified');
  assert.equal(directReadStatusReceipt('integration_status',{integrations:[]}).status,'not_verified');
  assert.equal(directReadStatusReceipt('integration_status',{integrations:[],_evidence:{effect:'read',receipt_id:'   '}}).status,'not_verified');
});
const src=readFileSync(new URL('../src/external-integrations.js',import.meta.url),'utf8');
const start=src.indexOf('export async function manageGitHub(');
const status=src.slice(start,src.indexOf("  if (action === 'list_commits')",start)).replace('export async function','async function')+'}\nmanageGitHub';
const adapter=fetch=>runInNewContext(status,{fetch,resolveProviderSecret:async()=>null,AbortSignal});
test('GitHub invalid or partial provider data never becomes invented defaults',async()=>{
  for(const payload of [{} ,null,{name:'Trinity-antigravity',full_name:'wrong/repository'}]){
    const r=await adapter(async()=>Response.json(payload))({},'fixture','status');
    assert.equal(r.success,false);
  }
  const valid=await adapter(async()=>Response.json({name:'Trinity-antigravity',full_name:'uscolective-byte/Trinity-antigravity'}))({},'fixture','status');
  assert.equal(valid.success,true);
  for(const property of ['default_branch','open_issues','stars','visibility','html_url'])assert.equal(valid.details[property],null);
});
