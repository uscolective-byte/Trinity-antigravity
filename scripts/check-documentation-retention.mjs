#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rotateDocumentation } from './rotate-documentation.mjs';

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prefix = '.documentation/previous/';
const maintained = p => /\.md$/i.test(p) && !p.split('/').some(s => !s || s.startsWith('.'))
  && !/^Archive\//i.test(p) && !/(^|\/)AGENTS\.md$/i.test(p);
function git(root,args,encoding='utf8') {
  return execFileSync('git',args,{cwd:root,encoding,maxBuffer:64*1024*1024});
}
const names = (root,args) => git(root,args).split('\0').filter(Boolean);
// CI is read-only. This guard never deletes, rewrites, commits, pushes or deploys.
function regular(root,name) {
  let target = root;
  for (const part of name.split('/')) {
    if (!part || part === '.' || part === '..' || path.isAbsolute(name)) throw new Error('Invalid path: '+name);
    target = path.join(target,part);
    const st = fs.lstatSync(target);
    if (st.isSymbolicLink()) throw new Error('Refusing symbolic link: '+name);
  }
  if (!fs.statSync(target).isFile()) throw new Error('Not a regular file: '+name);
  return fs.readFileSync(target);
}
export function checkDocumentation({root=defaultRoot,base='HEAD'}={}) {
  if (!base || base.startsWith('-')) throw new Error('Invalid base revision.');
  const resolved = git(root,['rev-parse','--verify',base+'^{commit}']).trim();
  const diff = (...filter) => names(root,['diff','--name-only','--no-renames','-z',...filter,resolved,'--']);
  const all = diff();
  const modified = new Set(diff('--diff-filter=M'));
  const activeDocs = new Set(diff('--diff-filter=AM').filter(maintained).filter(name=>{
    const current=regular(root,name);
    if (!modified.has(name)) return true;
    return !current.equals(git(root,['show',resolved+':'+name],null));
  }));
  const modifiedDocs = new Set([...modified].filter(name=>activeDocs.has(name)));
  const deletedDocs = new Set(diff('--diff-filter=D').filter(maintained));
  const result = rotateDocumentation({root,base:resolved,check:true});
  const errors = result.mismatches.map(name=>'Previous snapshot missing/stale: '+name);
  const warnings = [];
  if (all.some(name=>!name.startsWith('.documentation/')) && !activeDocs.size)
    errors.push('Every reviewed change set must include a new or content-updated maintained Markdown document.');
  const tracked = new Set(names(root,['ls-files','-z','--']));
  for (const backup of all.filter(name=>name.startsWith('.documentation/'))) {
    if (!backup.startsWith(prefix) || !maintained(backup.slice(prefix.length))) {
      errors.push('Unexpected generated documentation path: '+backup); continue;
    }
    const original=backup.slice(prefix.length);
    // The only allowed removal is an explicitly reviewed diff together with deletion of
    // the corresponding active document. Older content remains in Git; no deletion here.
    if (!tracked.has(backup) || !fs.existsSync(path.join(root,backup))) {
      if (!deletedDocs.has(original)) errors.push('Unexpected generated snapshot removal: '+backup);
      continue;
    }
    if (!modifiedDocs.has(original)) {
      errors.push('Generated snapshot changed without its active document: '+backup); continue;
    }
    if (!regular(root,backup).equals(git(root,['show',resolved+':'+original],null)))
      errors.push('Generated snapshot is not the prior document: '+backup);
  }
  // Existing orphaned/extra artifacts are inventory findings, never pruned automatically.
  for (const backup of [...tracked].filter(name=>name.startsWith('.documentation/'))) {
    if (!backup.startsWith(prefix) || !maintained(backup.slice(prefix.length))
        || !tracked.has(backup.slice(prefix.length))) {
      warnings.push('Review generated artifact (no automatic deletion): '+backup);
    } else {
      regular(root,backup);
    }
  }
  return {base:resolved, activeDocs:[...activeDocs], errors, warnings};
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  if (args.length!==2 || args[0]!=='--base') throw new Error('Usage: node scripts/check-documentation-retention.mjs --base COMMIT');
  const result=checkDocumentation({base:args[1]});
  for (const warning of result.warnings) console.warn(warning);
  for (const error of result.errors) console.error(error);
  console.log('Documentation 1+1: '+result.activeDocs.length+' updated/new, '+result.errors.length+' errors, '+result.warnings.length+' review findings.');
  if (result.errors.length) process.exitCode=1;
}
