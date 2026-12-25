import test from 'node:test';
import assert from 'node:assert/strict';
import {integrationSkills} from '../src/skillRegistry.js';
// Structural marker-only fixture exercises guard & storage, not a decoded photo or live generation.
const jpegFixture=Uint8Array.from([255,216,255,192,0,8,8,0,1,0,1,1,255,218,0,0,255,217]);
function fixture({enabled=true,provider=jpegFixture,readback='matched'}={}) {
  const calls={ai:0,put:0,get:0,keys:[]};let saved;
  const env={AI:{run:async()=>{calls.ai++;return provider;}},ARTIFACTS:{put:async(key,bytes,opts)=>{calls.put++;calls.keys.push(key);saved={key,bytes,opts};},get:async(key)=>{calls.get++;assert.equal(key,saved.key);if(readback==='missing')return null;return {httpMetadata:saved.opts.httpMetadata,arrayBuffer:async()=>readback==='mismatch'?Uint8Array.of(0).buffer:saved.bytes.buffer};}}};
  if(enabled)env.MEDIA_GENERATION_ENABLED='true';return {env,calls};
}
test('Copilot image requires Workers AI',async()=>assert.rejects(integrationSkills.generateImage('fixture',{}),/Workers AI/));
test('disabled generation never invokes model or storage',async()=>{const {env,calls}=fixture({enabled:false});await assert.rejects(integrationSkills.generateImage('fixture',env),/MEDIA_BLOCKED/);assert.deepEqual([calls.ai,calls.put,calls.get],[0,0,0]);});
test('R2-only binding cannot return an inaccessible ARTIFACTS image URL',async()=>{const {env,calls}=fixture();env.R2=env.ARTIFACTS;delete env.ARTIFACTS;await assert.rejects(integrationSkills.generateImage('fixture',env),/MEDIA_BLOCKED/);assert.deepEqual([calls.ai,calls.put,calls.get],[0,0,0]);});
test('SVG bytes rejected before storage',async()=>{const {env,calls}=fixture({provider:new TextEncoder().encode('<svg>preview</svg>')});await assert.rejects(integrationSkills.generateImage('fixture',env),/MEDIA_INVALID/);assert.deepEqual([calls.ai,calls.put,calls.get],[1,0,0]);});
test('no receipt when readback missing',async()=>{const {env,calls}=fixture({readback:'missing'});await assert.rejects(integrationSkills.generateImage('fixture',env),/MEDIA_INVALID/);assert.deepEqual([calls.ai,calls.put,calls.get],[1,1,1]);});
test('no receipt when readback differs',async()=>{const {env,calls}=fixture({readback:'mismatch'});await assert.rejects(integrationSkills.generateImage('fixture',env),/MEDIA_INVALID/);assert.deepEqual([calls.ai,calls.put,calls.get],[1,1,1]);});
test('matching fixture stores canonical private key only before returning matching URL',async()=>{const {env,calls}=fixture();const result=await integrationSkills.generateImage('fixture',env);assert.equal(result.key,`media/images/${result.id}.jpg`);assert.equal(result.url,`/api/assistant/media/images/${result.id}`);assert.deepEqual(calls.keys,[result.key]);assert.deepEqual([calls.ai,calls.put,calls.get],[1,1,1]);});
