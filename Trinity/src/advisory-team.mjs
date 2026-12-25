import { campaignMetrics } from '../../packages/trinity-v2/src/lib/expertise.mjs';
import { AGENTS } from './registry.js';
import { thinkAgent, withCoordinator } from './agent-os.js';
import { NEO_SENSEI } from './neo-sensei.mjs';
import { specialistRoles, specialistRole, specialistReportBoundary, specialistProfileText, specialistPrompt } from './specialist-roles.mjs';

const team = [...withCoordinator(AGENTS), {
  id:'anderson', name:'Trinity Anderson', role:'Ako tvár Trinity spoj odborné odporúčania do jedného návrhu. Vysvetli riziká a spôsob overenia.'
}];
const reply = (text, source) => Response.json({status:'module-text', text, ...(source ? {source} : {}), actionReceipts:[]},
  {headers:{'cache-control':'private, no-store'}});

const specialistSource = (role, state) => ({
  kind:'specialist-advisory', roleId:role.id, identityId:role.identity.id, roleName:role.name,
  mode:'advisory-only', state, independentAgentVerified:false,
  externalIdentityVerified:false, executionVerified:false, permissions:role.permissions,
});

async function specialistDraft(role, task, infer) {
  const message=specialistPrompt(role, task);
  if (message.length > 4000) return reply('Skráť zadanie, aby sa zmestilo aj s kontraktom roly.',
    specialistSource(role,'input-too-long'));
  // An existing text-only model invocation; no separate process or external task.
  // Never propagate provider-supplied receipts, next actions, URLs or privileges.
  let response;
  try { response=await infer(message); } catch { response=null; }
  if (!(response instanceof Response)) return Response.json({
    status:'chat-unavailable', reason:'inference-unavailable',
    source:specialistSource(role,'unverified'), actionReceipts:[],
  },{status:503,headers:{'cache-control':'private, no-store'}});
  let result;
  try { result=await response.json(); } catch { result=null; }
  if (!response.ok || result?.status !== 'generated-text' || result.verifiedAction !== false ||
      !Array.isArray(result.actionReceipts) || result.actionReceipts.length !== 0 ||
      typeof result.text !== 'string' || !result.text.trim() || result.text.length > 8000) {
    // Preserve only existing safe failure categories; no arbitrary provider text.
    const blocked=result?.status==='blocked-action-claim';
    const reason=['inference-timeout','inference-unavailable','invalid-inference-output'].includes(result?.reason)
      ? result.reason : 'inference-unavailable';
    return Response.json({status:blocked?'blocked-action-claim':'chat-unavailable',
      ...(blocked?{}:{reason}),source:specialistSource(role,'unverified'),actionReceipts:[]},
    {status:blocked?422:503,headers:{'cache-control':'private, no-store'}});
  }
  return reply(role.name+' · MODEL DRAFT / PORADNÝ NÁVRH\n'+specialistReportBoundary+
    '\nStav: návrh; dôkaz vykonania: žiadny. Nasledujúci text je výstup modelu, nie nezávislá kontrola.\n\n'+result.text,
    specialistSource(role,'draft'));
}

// Only role descriptions reach inference. Never pass tool bindings or historical messages.
export function advisoryTeam(command, infer) {
  const match = /^\/agent\s+([a-z0-9-]+)\s+(.+)$/isu.exec(command);
  if (!match) return reply('Poradné roly Trinity · /agent backend Navrhni API\n' +
    team.map(a => a.id + ' — ' + a.name).join('\n') +
    '\n\nMatrix Crew · 10 samostatne pomenovaných poradných kontraktov, nie samostatne spustených agentov.\n' +
    specialistRoles.map(a=>a.id+' — '+a.name+' · '+a.labelSk).join('\n')+
    '\n/agent <id> profil · kontrakt; /agent <id> report · stav dôkazov.');
  // Neo reuses the already proven advisory receipt boundary; no separate registry or runner.
  const id = match[1].toLowerCase();
  const specialist = id === NEO_SENSEI.id ? NEO_SENSEI : specialistRole(id);
  if (specialist) {
    const task=match[2].trim();
    if (/^(?:profil|profile)$/iu.test(task)) return reply(specialistProfileText(specialist),
      specialistSource(specialist,'contract'));
    if (/^(?:report|status)$/iu.test(task)) return reply(
      specialist.name+' · REPORT STAVU\n'+specialistReportBoundary+
      '\nStav samostatnej práce: neoverený. Tento kontrakt nemá históriu vykonaných úloh ani pripojené externé identity.'+
      '\nPotrebný dôkaz: '+specialist.evidence+'\nĎalší krok: /agent '+specialist.id+' <úloha> pripraví návrh.',
      specialistSource(specialist,'unverified'));
    const decision=thinkAgent(specialist,{text:task});
    if (decision.decision !== 'draft') return reply(decision.reason,specialistSource(specialist,'unverified'));
    return specialistDraft(specialist,task,infer);
  }
  const agent = team.find(a => a.id === match[1].toLowerCase());
  if (!agent) return reply('Neznáma rola. Zoznam zobrazíš cez /tim.');
  if (agent.id === 'anderson' && /^kampan(?:\s|$)/iu.test(match[2])) {
    const values=match[2].trim().split(/\s+/).slice(1);
    const help='Použi /agent anderson kampan 5000 20000 10 (reklama a tržby v centoch, počet nových zákazníkov).';
    if (values.length!==3 || values.some(v=>!/^\d+$/.test(v))) return reply(help);
    const [spendCents,revenueCents,customers]=values.map(Number);
    const m=campaignMetrics({spendCents,revenueCents,customers});
    if (!m) return reply(help);
    const euros=n=>(n/100).toFixed(2)+' €';
    return reply('ROAS '+(m.roas===null?'neurčené':m.roas.toFixed(2)+'×')+
      '\nCena za zákazníka '+(m.acquisitionCents===null?'neurčená':euros(Math.round(m.acquisitionCents)))+
      '\nTržby po odpočítaní reklamy '+euros(m.afterAdsCents)+' pred ďalšími nákladmi.');
  }
  const decision = thinkAgent(agent,{text:match[2]});
  if (decision.decision !== 'draft') return reply(decision.reason);
  const message = 'Priprav iba odborný návrh. Rola: ' + agent.name + '. ' + agent.role +
    '\nUveď spôsob overenia. Nevykonávaj akcie. Zadanie:\n' + match[2];
  if (message.length > 4000) return reply('Skráť zadanie, aby sa zmestilo aj s popisom roly.');
  return infer(message);
}
