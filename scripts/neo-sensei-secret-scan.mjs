// Scan committed PR-diff text blobs, never arbitrary working-tree paths or symlinks.
// Only counts/categories are reported; no raw values, paths or snippets.
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const repo = fileURLToPath(new URL('../', import.meta.url));
const sha = /^[0-9a-f]{40}$/u;
const patterns = Object.freeze([
  ['provider-key', /(?:sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{20,}|cfut_[A-Za-z0-9_-]{12,})/u],
  ['source-control-key', /(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})/u],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/u],
  ['bearer', /Bearer\s+[A-Za-z0-9._~+\/-]{24,}/u],
]);
export function classifySecretText(text) {
  if(typeof text !== 'string') throw new TypeError('Expected text');
  return patterns.filter(([,pattern])=>pattern.test(text)).map(([category])=>category);
}
const isText = /(?:\.(?:mjs|cjs|js|ts|tsx|jsx|json|jsonc|yml|yaml|md|sql|txt|py|ps1|sh|toml|ini|conf|env|html|xml|css|properties|pem|key)|(?:^|\/)Dockerfile|(?:^|\/)\.env(?:\.[^/]+)?)$/iu;
const git = args => {
  const x = spawnSync('git',['--no-replace-objects','--literal-pathspecs',...args],{cwd:repo,encoding:null,maxBuffer:8*1024*1024,timeout:30000});
  if(x.status!==0 || x.error)throw new Error('Git object scan unavailable');
  return x.stdout;
};

export function scanCommittedDiff(base,head) {
  if(!sha.test(base)||!sha.test(head))throw new Error('Expected exact commit SHAs');
  for(const id of [base,head]) {
    if(git(['cat-file','-t',id]).toString().trim()!=='commit')throw new Error('Expected commit objects');
  }
  git(['merge-base','--is-ancestor',base,head]);
  const paths=git(['diff','--no-ext-diff','--no-textconv','--name-only','-z','--diff-filter=ACMRT',base,head,'--']).toString('utf8').split('\0').filter(Boolean);
  const categories=new Map();
  let scanned=0,skipped=0,blocked=0;
  const add=category=>categories.set(category,(categories.get(category)||0)+1);
  for(const name of paths) {
    if(/\.dpapi(?:$|\/)/iu.test(name)){add('dpapi-path');blocked++;continue;}
    const raw=git(['ls-tree','-z',head,'--',name]).toString('utf8');
    const match=/^(100644|100755) blob ([a-f0-9]{40})\t([^\0]+)\0$/u.exec(raw);
    if(!match||match[3]!==name){add('nonregular-or-unreadable');blocked++;continue;}
    if(!isText.test(name)){skipped++;continue;}
    const size=Number(git(['cat-file','-s',match[2]]).toString().trim());
    if(!Number.isSafeInteger(size)||size>4*1024*1024){add('oversized-text');blocked++;continue;}
    const bytes=git(['cat-file','blob',match[2]]);
    if(bytes.length!==size||bytes.includes(0)){add('unreadable-text');blocked++;continue;}
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{add('invalid-text');blocked++;continue;}
    scanned++;
    const findings=classifySecretText(text);
    if(findings.length){blocked++;for(const category of findings)add(category);}
  }
  return {status:blocked?'FAIL':'STRUCTURAL_OK_ONLY',scanned,skipped,blocked,categories:Object.fromEntries(categories),scope:'committed PR text blobs; heuristic only; no secrets or paths printed'};
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{
    if(process.argv.length!==4)throw new Error('Expected two exact commit SHAs');
    const result=scanCommittedDiff(process.argv[2],process.argv[3]);
    console.log(JSON.stringify(result));
    if(result.blocked)process.exitCode=1;
  }catch{ console.error('Neo secret scan blocked: invalid scope or Git object error');process.exitCode=2; }
}
