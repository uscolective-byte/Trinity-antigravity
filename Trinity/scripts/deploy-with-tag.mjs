import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
export function releaseTag({head,branch,dirty,approved,remote}){
  if(dirty)throw Error('Dirty working tree. Release blocked.');
  if(branch!=='main'||!/^[a-f0-9]{40}$/.test(head)||head!==approved||head!==remote)
    throw Error('Expected the exact approved main SHA.');
  return head;
}
export function deploymentArgs(args,tag){
  const [flag,sha,...extra]=args;
  if(flag!=='--tag'||sha!==tag)throw Error('Missing or inconsistent --tag');
  if(extra.length!==4||extra[0]!=='--var'||extra[2]!=='--var'||
    !/^TRINITY_OWNER_EMAILS:[a-z0-9@._+%,\-]+$/i.test(extra[1])||
    !/^GOOGLE_OWNER_RECOVERY_EMAIL:[a-z0-9@._+%,\-]+$/i.test(extra[3]))
    throw Error('Expected reviewed owner settings from the manual workflow.');
  const lists=[extra[1],extra[3]].map(pair=>pair.split(':')[1].toLowerCase().split(','));
  if(lists.some(list=>list.length>50||list.some(value=>!/^[-a-z0-9._+%]+@[-a-z0-9.]+\.[a-z]{2,63}$/.test(value)))||
    lists[1].some(item=>!lists[0].includes(item)))throw Error('Invalid production identity list.');
  return ['deploy','--config','wrangler.jsonc','--env=','--tag',tag,...extra];
}
function main(){
  const env=process.env;
  const repo='uscolective-byte/Trinity-antigravity';
  if(env.GITHUB_EVENT_NAME!=='workflow_dispatch'||env.GITHUB_REPOSITORY!==repo||
     env.GITHUB_ACTOR!=='uscolective-byte'||(env.GITHUB_TRIGGERING_ACTOR||env.GITHUB_ACTOR)!==env.GITHUB_ACTOR||env.GITHUB_REF!=='refs/heads/main'||
     env.GITHUB_SHA!==env.EXPECTED_COMMIT_SHA||env.TRINITY_RELEASE_APPROVED!=='true')
    throw Error('Use the manual owner-approved production workflow.');
  const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url)));
  if(!config.account_id||config.account_id!==env.CLOUDFLARE_ACCOUNT_ID)
    throw Error('Production account mismatch.');
  const remote=git('ls-remote','--exit-code','https://github.com/'+repo+'.git','refs/heads/main').split(/\s/)[0];
  const tag=releaseTag({head:git('rev-parse','HEAD'),branch:git('branch','--show-current'),
    dirty:git('status','--porcelain','--untracked-files=all'),approved:env.EXPECTED_COMMIT_SHA,remote});
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--check')return;
  const command=deploymentArgs(args,tag);
  const {status,error}=spawnSync(fileURLToPath(new URL('../node_modules/.bin/wrangler',import.meta.url)),command,{cwd,stdio:'inherit'});
  if(error||status!==0)throw Error('Tagged deployment failed.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
