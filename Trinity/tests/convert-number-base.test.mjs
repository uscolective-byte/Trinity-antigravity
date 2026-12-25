import test from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {convertNumberBase,convertNumberBaseSchema} from '../src/number-base.js';
import {PRACTICAL_TOOL_SCHEMAS,PRACTICAL_TOOL_NAMES,PRACTICAL_TOOL_HELP,runPracticalTool} from '../src/practical-skills.js';
import {TOOL_SCHEMAS,TOOL_HELP,runTool} from '../src/tools.js';
import {AGENTS} from '../src/registry.js';
import {PLUGINS} from '../src/plugins.js';
const c=(value,from_base,to_base,extra={})=>convertNumberBase({value,from_base,to_base,...extra});
test('schema strict and exposed to actual registry, alongside unrelated tools',()=>{
  assert.equal(z.toJSONSchema(convertNumberBaseSchema).additionalProperties,false);
  assert.equal(TOOL_SCHEMAS.convert_number_base,PRACTICAL_TOOL_SCHEMAS.convert_number_base);
  assert.ok(PRACTICAL_TOOL_NAMES.includes('convert_number_base'));
  assert.match(PRACTICAL_TOOL_HELP.convert_number_base,/BigInt/);
  assert.equal(TOOL_HELP.convert_number_base,PRACTICAL_TOOL_HELP.convert_number_base);
  assert.ok(TOOL_SCHEMAS.calculate);assert.ok(TOOL_SCHEMAS.statistics);
  assert.ok(AGENTS.some(a=>a.tools.includes('convert_number_base') && a.tools.includes('calculate')));
  assert.ok(PLUGINS.some(p=>p.id==='calculator'&&p.tools.includes('calculate')&&p.tools.includes('convert_number_base')));
});
test('actual runTool dispatch via ordinary calculator plugin, unrelated tool unaffected',async()=>{
  const agent=AGENTS.find(a=>a.tools.includes('convert_number_base')&&a.tools.includes('calculate'));
  const r=await runTool({},agent,'convert_number_base',{value:'0x8_9ab',from_base:16,to_base:2});
  assert.equal(r.result,BigInt('0x89ab').toString(2));assert.equal(r.decimal_exact,BigInt('0x89ab').toString());
  assert.equal((await runTool({},agent,'calculate',{operation:'add',values:[12,10]})).result,22);
});
test('matching prefix sign and separators, no float rounding',()=>{
  assert.equal(c('  -0Xff_ff  ',16,10).decimal_exact,'-65535');
  assert.equal(c('+0b1_011',2,16,{uppercase:true}).result,'B');
  assert.equal(c('0o707',8,2).result,'111000111');
  assert.equal(c('123456789012345678901234567890',10,16).result,123456789012345678901234567890n.toString(16));
});
test('plain digit width excludes sign; nullable width normalizes; never negative zero',()=>{
  assert.equal(c('-0',10,2).result,'0');assert.equal(c('-7',10,16,{bit_width:4}).result,'-0007');
  assert.equal(c('00',10,10,{bit_width:null}).bit_width,null);
  assert.throws(()=>c('256',10,16,{bit_width:2}),/BASE_OVERFLOW/);
});
test('twos-complement output only signed range, width=1 edge',()=>{
  assert.equal(c('-128',10,2,{twos_complement:true,bit_width:8}).result,'10000000');
  assert.equal(c('127',10,2,{twos_complement:true,bit_width:8}).result,'01111111');
  assert.equal(c('-1',10,2,{twos_complement:true,bit_width:1}).result,'1');
  assert.equal(c('0',10,2,{twos_complement:true,bit_width:1}).result,'0');
  assert.throws(()=>c('11111111',2,2,{twos_complement:true,bit_width:8}),/BASE_OVERFLOW/);
  assert.throws(()=>c('-129',10,2,{twos_complement:true,bit_width:8}),/BASE_OVERFLOW/);
  assert.throws(()=>c('1',10,16,{twos_complement:true,bit_width:8}),/BASE_INVALID/);
  assert.throws(()=>c('1',10,2,{twos_complement:true}),/BASE_INVALID/);
});
test('reject malformed digits prefixes separators and whitespace without echoing input',()=>{
  for(const [v,b] of [['1__0',2],['_10',2],['10_',2],['0x_f',16],['0b12',2],['0x10',10],['0b10',16],['0x',16],['+',10],['1 2',10],['1.5',10],['1e3',10],['１２',10],['0b1__1',2]])assert.throws(()=>c(v,b,10),/BASE_INVALID/);
});
test('strict data types and bounds; cap intermediate magnitude',()=>{
  for (const input of [{value:3,from_base:10,to_base:2},{value:'1',from_base:1,to_base:2},{value:'1',from_base:10,to_base:37},{value:'1',from_base:10,to_base:2,unspecified:true},{value:'1',from_base:10,to_base:2,bit_width:4097},{value:'1',from_base:10,to_base:2,uppercase:'yes'},{value:'1'.repeat(8197),from_base:2,to_base:16}]) assert.throws(()=>convertNumberBase(input));
  assert.equal(c('1'.repeat(4096),2,16).result,'f'.repeat(1024));
  assert.throws(()=>c('z'.repeat(4096),36,2),/BASE_LIMIT/);
});
