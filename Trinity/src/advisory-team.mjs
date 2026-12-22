import { AGENTS } from './registry.js';
import { thinkAgent, withCoordinator } from './agent-os.js';

const team = withCoordinator(AGENTS);
const reply = text => Response.json({status:'module-text', text, actionReceipts:[]},
  {headers:{'cache-control':'private, no-store'}});

// Only role descriptions reach inference. Never pass tool bindings or historical messages.
export function advisoryTeam(command, infer) {
  const match = /^\/agent\s+([a-z0-9-]+)\s+(.+)$/isu.exec(command);
  if (!match) return reply('Poradné roly Trinity · /agent backend Navrhni API\n' +
    team.map(a => a.id + ' — ' + a.name).join('\n'));
  const agent = team.find(a => a.id === match[1].toLowerCase());
  if (!agent) return reply('Neznáma rola. Zoznam zobrazíš cez /tim.');
  const decision = thinkAgent(agent,{text:match[2]});
  if (decision.decision !== 'draft') return reply(decision.reason);
  const message = 'Priprav iba odborný návrh. Rola: ' + agent.name + '. ' + agent.role +
    '\nUveď spôsob overenia. Nevykonávaj akcie. Zadanie:\n' + match[2];
  if (message.length > 4000) return reply('Skráť zadanie, aby sa zmestilo aj s popisom roly.');
  return infer(message);
}
