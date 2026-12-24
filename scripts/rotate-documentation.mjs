#!/usr/bin/env node
// Maintained Markdown uses one active file and one previous release snapshot.
// Older copies remain recoverable in Git history, not in the active checkout.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const previousDirectory = '.documentation/previous';

function git(root, args, encoding = 'utf8') {
  return execFileSync('git', args, { cwd: root, encoding, maxBuffer: 64 * 1024 * 1024 });
}
function isMaintained(name) {
  return /\.md$/i.test(name)
    && !name.split('/').some(part => part.startsWith('.'))
    && !/^Archive\//i.test(name)
    && !/(^|\/)AGENTS\.md$/i.test(name);
}
function confinedPath(root, relative, allowMissing = false) {
  const segments = relative.split('/');
  if (segments.some(s => !s || s === '.' || s === '..') || path.isAbsolute(relative)) {
    throw new Error('Invalid repository-relative path: ' + relative);
  }
  let target = root;
  for (const segment of segments) {
    target = path.join(target, segment);
    let st;
    try { st = fs.lstatSync(target); }
    catch (error) { if (allowMissing && error.code === 'ENOENT') continue; throw error; }
    if (st.isSymbolicLink()) throw new Error('Refusing symbolic link: ' + relative);
  }
  return target;
}
export function rotateDocumentation({root = defaultRoot, base = 'HEAD', check = false} = {}) {
  // Resolve to a commit before reading content; do not let untrusted refs become flags.
  if (!base || base.startsWith('-')) throw new Error('Invalid base revision.');
  const resolved = git(root, ['rev-parse', '--verify', base + '^{commit}']).trim();
  const changed = git(root, ['diff', '--name-only', '--diff-filter=M', '--no-renames', '-z', resolved, '--', '*.md'])
    .split('\0').filter(isMaintained);
  const updated = [];
  const mismatches = [];
  for (const name of changed) {
    const currentPath = confinedPath(root, name);
    if (!fs.statSync(currentPath).isFile()) throw new Error('Not a regular document: ' + name);
    const previous = git(root, ['show', resolved + ':' + name], null);
    if (fs.readFileSync(currentPath).equals(previous)) continue;
    const backupPath = confinedPath(root, previousDirectory + '/' + name, true);
    let equal = false;
    if (fs.existsSync(backupPath)) {
      if (!fs.statSync(backupPath).isFile()) throw new Error('Not a regular backup: ' + name);
      equal = fs.readFileSync(backupPath).equals(previous);
    }
    if (equal) continue;
    if (check) { mismatches.push(name); continue; }
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.writeFileSync(backupPath, previous);
    updated.push(name);
  }
  return { base: resolved, changed, updated, mismatches };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let base = 'HEAD';
  let check = false;
  while (args.length) {
    const arg = args.shift();
    if (arg === '--check') check = true;
    else if (arg === '--base' && args.length) base = args.shift();
    else throw new Error('Usage: node scripts/rotate-documentation.mjs [--base COMMIT] [--check]');
  }
  const result = rotateDocumentation({ base, check });
  for (const name of result.updated) console.log('Previous snapshot updated: ' + name);
  for (const name of result.mismatches) console.error('Previous snapshot missing/stale: ' + name);
  console.log('Documentation: ' + result.changed.length + ' changed, ' + result.updated.length + ' backed up, ' + result.mismatches.length + ' missing/stale.');
  if (result.mismatches.length) process.exitCode = 1;
}
