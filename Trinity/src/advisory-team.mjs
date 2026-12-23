import { campaignMetrics } from '../../packages/trinity-v2/src/lib/expertise.mjs';
import { AGENTS } from './registry.js';
import { thinkAgent, withCoordinator } from './agent-os.js';

const team = [...withCoordinator(AGENTS), {
  id:'anderson', name:'Trinity Anderson', role:'Ako tvár Trinity spoj odborné odporúčania do jedného návrhu. Vysvetli riziká a spôsob overenia.'
}];
const reply = text => Response.json({status:'module-text', text, actionReceipts:[]},
  {headers:{'cache-control':'private, no-store'}});

// Only role descriptions reach inference. Never pass tool bindings or historical messages.
export function advisoryTeam(command, infer) {
  const match = /^\/agent\s+([a-z0-9-]+)\s+(.+)$/isu.exec(command);
  if (!match) return reply('Poradné roly Trinity · /agent backend Navrhni API\n' +
    team.map(a => a.id + ' — ' + a.name).join('\n'));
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
