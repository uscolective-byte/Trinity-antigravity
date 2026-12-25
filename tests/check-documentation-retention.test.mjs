import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {rotateDocumentation} from '../scripts/rotate-documentation.mjs';
import {checkDocumentation} from '../scripts/check-documentation-retention.mjs';
function repo(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'trinity-docs-check-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  git('init','-q');git('config','user.email','test@example.invalid');git('config','user.name','Test');
  const write=(name,value)=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,value);};
  const read=name=>fs.readFileSync(path.join(root,name),'utf8');
  const stage=()=>git('add','-A');
  const commit=()=>{stage();git('commit','-qm','fixture');return git('rev-parse','HEAD');};
  write('README.md','one\n');write('Archive/evidence.md','retain\n');write('src/index.js','one\n');
  const base=commit();
  return {root,git,write,read,stage,commit,base};
}
test('all reviewed code/config/workflow/test changes require an active documentation update', t=>{
  const r=repo(t);r.write('scripts/build.sh','changed');r.stage();
  assert.match(checkDocumentation(r).errors.join('\n'),/Every reviewed change set/);
  r.write('README.md','two\n');r.stage();
  assert.match(checkDocumentation(r).errors.join('\n'),/Previous snapshot missing\/stale/);
  rotateDocumentation(r);r.stage();
  assert.deepEqual(checkDocumentation(r).errors,[]);
  assert.equal(r.read('.documentation/previous/README.md'),'one\n');
});
test('new maintained document needs no previous version and archive-only edits cannot substitute for docs', t=>{
  const r=repo(t);r.write('Archive/evidence.md','changed');r.stage();
  assert.match(checkDocumentation(r).errors.join('\n'),/Every reviewed change set/);
  r.write('docs/change.md','new');r.stage();
  assert.deepEqual(checkDocumentation(r).errors,[]);
  assert.equal(fs.existsSync(path.join(r.root,'.documentation')),false);
});
test('generated documents cannot be forged, changed alone, or duplicated at another generated path', t=>{
  const r=repo(t);r.write('README.md','two\n');r.stage();rotateDocumentation(r);r.stage();
  assert.deepEqual(checkDocumentation(r).errors,[]);
  const second=r.commit();
  r.write('.documentation/previous/README.md','forged');r.stage();
  assert.match(checkDocumentation({...r,base:second}).errors.join('\n'),/without its active document/);
  r.write('.documentation/previous/README.v1.md','extra');r.stage();
  assert.match(checkDocumentation({...r,base:second}).errors.join('\n'),/without its active document/);
  r.write('.documentation/ancient.md','extra');r.stage();
  assert.match(checkDocumentation({...r,base:second}).errors.join('\n'),/Unexpected generated documentation path/);
});
test('existing orphan generated snapshot is report-only and untouched; archive never pruned', t=>{
  const r=repo(t);r.write('.documentation/previous/docs/deleted.md','old');const b=r.commit();
  const result=checkDocumentation({...r,base:b});
  assert.equal(result.errors.length,0);
  assert.match(result.warnings.join('\n'),/docs\/deleted.md/);
  assert.equal(r.read('.documentation/previous/docs/deleted.md'),'old');
  assert.equal(r.read('Archive/evidence.md'),'retain\n');
});
test('two releases keep one previous slot and older Git history is still accessible', t=>{
  const r=repo(t);r.write('README.md','two\n');r.stage();rotateDocumentation(r);const b=r.commit();
  r.write('README.md','three\n');r.stage();rotateDocumentation({...r,base:b});r.stage();
  assert.deepEqual(checkDocumentation({...r,base:b}).errors,[]);
  assert.equal(r.read('.documentation/previous/README.md'),'two\n');
  assert.equal(r.git('show',r.base+':README.md'),'one');
  assert.deepEqual(fs.readdirSync(path.join(r.root,'.documentation/previous')),['README.md']);
});
test('a symlink backup is rejected without modifying its target',t=>{
  const r=repo(t);r.write('README.md','two\n');r.stage();
  fs.mkdirSync(path.join(r.root,'.documentation/previous'),{recursive:true});
  fs.symlinkSync(path.join(r.root,'Archive/evidence.md'),path.join(r.root,'.documentation/previous/README.md'));
  r.stage();
  assert.throws(()=>checkDocumentation(r),/symbolic link/);
  assert.equal(r.read('Archive/evidence.md'),'retain\n');
});
