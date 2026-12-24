import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { rotateDocumentation } from '../scripts/rotate-documentation.mjs';

function repo(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trinity-docs-retention-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.email', 'test@example.invalid'); git('config', 'user.name', 'Test');
  const write = (name, value) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), value);
  };
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const commit = () => { git('add', '.'); git('commit', '-qm', 'Doc change'); return git('rev-parse', 'HEAD'); };
  return { root, git, write, read, commit };
}
test('new version rotates exactly one previous version, check detects missing backup', t => {
  const r = repo(t);
  r.write('docs/guide.md', 'version one\n');
  r.write('README.md', 'README old\n');
  const base1 = r.commit();
  r.write('docs/guide.md', 'version two\n');
  r.write('README.md', 'README new\n');
  assert.deepEqual(rotateDocumentation({root:r.root, base:base1, check:true}).mismatches, ['README.md','docs/guide.md']);
  assert.equal(fs.existsSync(path.join(r.root, '.documentation')), false);
  assert.equal(rotateDocumentation({root:r.root, base:base1}).updated.length, 2);
  assert.equal(r.read('.documentation/previous/docs/guide.md'), 'version one\n');
  assert.equal(rotateDocumentation({root:r.root, base:base1, check:true}).mismatches.length, 0);
  const base2 = r.commit();
  r.write('docs/guide.md', 'version three\n');
  rotateDocumentation({root:r.root, base:base2});
  assert.equal(r.read('.documentation/previous/docs/guide.md'), 'version two\n');
  assert.equal(r.read('docs/guide.md'), 'version three\n');
  assert.deepEqual(fs.readdirSync(path.join(r.root,'.documentation/previous/docs')), ['guide.md']);
  assert.equal(r.git('show',base1+':docs/guide.md'), 'version one');
});
test('new, deleted, unchanged, archive, non-doc files do not create or remove snapshots', t => {
  const r = repo(t);
  r.write('Archive/ledger.md','historic evidence');
  r.write('docs/current.md','keep');
  r.write('docs/old.md','old');
  r.write('AGENTS.md','instruction');
  r.write('src/code.js','one');
  const base = r.commit();
  r.write('Archive/ledger.md','updated archive');
  r.write('docs/new.md','new');
  r.write('AGENTS.md','updated instruction');
  r.write('src/code.js','two');
  fs.unlinkSync(path.join(r.root,'docs/old.md'));
  assert.equal(rotateDocumentation({root:r.root, base}).updated.length,0);
  assert.equal(fs.existsSync(path.join(r.root,'.documentation')), false);
  assert.equal(r.read('docs/current.md'),'keep');
  assert.equal(r.git('show',base+':docs/old.md'),'old');
});
test('refuses backup symlink and preserves target', t => {
  const r = repo(t);
  r.write('docs/guide.md','one');
  const base=r.commit();
  r.write('docs/guide.md','two');
  r.write('target.md','unchanged');
  fs.mkdirSync(path.join(r.root,'.documentation/previous/docs'),{recursive:true});
  fs.symlinkSync(path.join(r.root,'target.md'), path.join(r.root,'.documentation/previous/docs/guide.md'));
  assert.throws(()=>rotateDocumentation({root:r.root,base}),/symbolic link/);
  assert.equal(r.read('target.md'),'unchanged');
});
