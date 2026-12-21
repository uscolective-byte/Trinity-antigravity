import {services} from './agent-services.js';
import {HttpError,readJSON} from './security.js';

export const AGENT_OS_VERSION=1;
export const MAIN_WORKER='trinity';
// The group ordinal is part of the stable address, independent of binding aliases.
const groups=[
  ['analyzer','requirements'],['architect','architect'],['planner','planner'],
  ['codegen','backend'],['tester','qa'],['memory','memory-curator'],
  ['optimizer','performance'],['sentinel','security']
];
const roles=['scout','planner','maker','checker'];
const slots=125;
const blocked={approve:false,send_external:false,pay:false,deploy:false,execute:false};
const neo={id:'neo',name:'Neo',cluster:'development',role:'Coding master. Vedie zasadnutia, navrhuje a aplikuje zlepšenia v schválenom rozsahu.'};

export function agentOSFor(agent){
  return {os:'agent-os-v1',id:agent.id,agent:agent.name,group:agent.cluster,
    identity:{role:agent.role,mission:agent.mission||agent.role},
    brain:{memory:['working','semantic','episodic'],persistent:false},
    agents:roles.map(role=>({name:agent.id+'-'+role,role,permissions:{...blocked,
      read:role!=='maker',create:role==='planner'||role==='maker'}})),
    permissions:{...blocked,read:true,create:true},sync:{reportsTo:MAIN_WORKER,mode:'draft-only'}};
}

export function workerProfiles(env) {
  const targets=new Map();
  for(const [binding,target] of Object.entries(services)){
    if(!targets.has(target))targets.set(target,[]);
    targets.get(target).push(binding);
  }
  return [...targets].map(([target,aliases])=>{
    const i=groups.findIndex(([name])=>target==='aura_'+name && services['AURA_'+name.toUpperCase()]===target);
    const binding=i<0?null:'AURA_'+groups[i][0].toUpperCase();
    const available=binding!==null && typeof env[binding]?.fetch==='function';
    return {target,aliases,os:'worker-os-v1',reportsTo:MAIN_WORKER,mode:'plan-only',
      permissions:{...blocked},binding,assignedRole:i<0?null:groups[i][1],
      state:i<0?'unassigned':available?'bound-unverified':'missing',
      allocation:i<0?null:{first:i*slots+1,last:(i+1)*slots,count:slots}};
  });
}

export function antAddress(profiles,number){
  if(!Number.isInteger(number)||number<1||number>groups.length*slots)return null;
  const group=profiles.find(p=>p.allocation && number>=p.allocation.first && number<=p.allocation.last);
  if(!group||group.state!=='bound-unverified')return null;
  return {number,target:group.target,role:group.assignedRole,mode:'plan-only'};
}

export function thinkAgent(agent,task){
  if(!agent)return {ok:false,decision:'unknown_agent',reason:'Neznámy agent.',externalActionPerformed:false};
  const prohibited=/real woman|skutočná žena|prostitut/iu.test(task.text);
  const options=[
    {action:'draft',score:50,reason:'Iba návrh.'},
    {action:'ask_basterix',score:task.externalEffect?90:30,reason:'Vonkajší účinok vyžaduje súhlas vlastníka.'},
    {action:'refuse',score:prohibited?100:0,reason:'Neprípustné zavádzanie o identite.'},
    {action:'escalate_main',score:task.urgent?80:20,reason:'Prioritné posúdenie hlavnou Trinity.'}
  ].sort((a,b)=>b.score-a.score);
  const best=options[0];
  return {ok:true,agent:agent.id,decision:best.action,reason:best.reason,options,
    approvalRequired:best.action!=='draft',agents:agentOSFor(agent).agents.map(a=>a.name),
    sync:{reportsTo:MAIN_WORKER},externalActionPerformed:false,actionReceipts:[]};
}

export async function agentRequest(request,env,user,registry){
  if(user?.role!=='owner')throw new HttpError(403,'Owner required');
  const agents=registry.some(a=>a.id==='neo')?registry:[...registry,neo];
  const profiles=workerProfiles(env);
  const path=new URL(request.url).pathname;
  const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
  if(path==='/api/agent-os' && request.method==='GET'){
    return reply({version:AGENT_OS_VERSION,mainWorker:MAIN_WORKER,agents:agents.map(agentOSFor),
      workers:profiles,registryCount:registry.length,plannedSlots:slots*groups.length,
      boundSlots:profiles.reduce((n,p)=>n+(p.state==='bound-unverified'?p.allocation.count:0),0),
      dispatchEnabled:false});
  }
  if(path!=='/api/agent-os/think'||request.method!=='POST')throw new HttpError(405,'Unsupported method');
  if(request.headers.get('origin')!==new URL(request.url).origin)throw new HttpError(403,'Origin required');
  const input=await readJSON(request,8192);
  const task=input?.task;
  if(typeof input?.agent!=='string'||Object.keys(input).some(k=>!['agent','task','ant'].includes(k))||
     !task||typeof task.text!=='string'||!task.text.trim()||task.text.length>1500||
     Object.keys(task).some(k=>!['text','urgent','externalEffect'].includes(k))||
     ['urgent','externalEffect'].some(k=>k in task&&typeof task[k]!=='boolean'))
    throw new HttpError(400,'Invalid agent task');
  const agent=agents.find(a=>a.id===input.agent||a.name===input.agent);
  const result=thinkAgent(agent,task);
  if(!result.ok)return reply(result,404);
  if('ant' in input){
    const address=antAddress(profiles,input.ant);
    if(!address||address.role!==agent.id)throw new HttpError(409,'Unavailable or mismatched assignment');
    result.assignment=address;
  }
  const auditId=crypto.randomUUID();
  const summary=JSON.stringify({agent:agent.id,decision:result.decision,reason:result.reason,ant:input.ant});
  try{
    const row=await env.DB.prepare('INSERT INTO audit_logs (id,actor,environment,action,payload,timestamp) VALUES (?,?,?,?,?,?)')
      .bind(auditId,'owner',new URL(request.url).hostname,'agent-os.think',summary,Date.now()).run();
    if(row?.meta?.changes!==1)throw Error();
  }catch{throw new HttpError(503,'Decision audit unavailable')}
  return reply({...result,auditId});
}
