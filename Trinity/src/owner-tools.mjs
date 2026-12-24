import targets from './service-targets.json' with {type:'json'};
import {backgroundReport} from './background-cycle.mjs';

export const serviceBindings = Object.freeze(Object.keys(targets));

async function systemReport(env, filter) {
  const match = filter.toLowerCase();
  const selected = serviceBindings.filter(k => !match || [k, targets[k]].some(v => v.toLowerCase() === match));
  if (!selected.length) return 'Neznáma služba. Príkaz /system vypíše katalóg.';
  const lines = selected.map(k => k + ' → ' + targets[k] +
    (typeof env[k]?.fetch === 'function' ? '' : ' (väzba chýba)'));
  const services = new Set(selected.map(k=>targets[k]));
  let health;
  try {
    const row = await env.DB.prepare("SELECT details FROM ops_events WHERE action='scheduled_health_check' ORDER BY id DESC LIMIT 1").first();
    const record = JSON.parse(row.details);
    if (Number.isInteger(record.total) && Number.isInteger(record.reachable) && Array.isArray(record.failed)) {
      const failed = selected.filter(k => record.failed.includes(k));
      health = 'Kontrola ' + new Date(record.checked_at).toISOString() + ' • dostupné ' +
        record.reachable + '/' + record.total + ' kontrolovaných väzieb.' +
        (failed.length ? ' Problém: ' + failed.join(', ') : '');
    }
  } catch { /* Missing evidence leaves health unknown. */ }
  return ['Trinity • ' + services.size + ' služieb, ' + selected.length + ' väzieb',
    health || 'Poslednú kontrolu dostupnosti neviem overiť.',
    'Katalóg nepotvrdzuje funkčnosť jednotlivých nástrojov.', ...lines].join('\n');
}

export async function research(service, query) {
  if (!query || query.length > 200) return 'Použi /research a verejnú tému do 200 znakov. Téma sa odošle na Wikipédiu.';
  if (!service?.fetch) return 'Výskumný nástroj nie je pripojený.';
  try {
    const reply = await service.fetch('https://trinity.internal/research', {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({query}), signal:AbortSignal.timeout(11500), redirect:'error',
    });
    if (!reply.ok) throw Error();
    const result = await reply.json();
    if (result.status === 'no-results') return 'Wikipedia nenašla k téme žiadny použiteľný výňatok.';
    if (result.status !== 'sources-found' || !Array.isArray(result.sources)) throw Error();
    const sources = result.sources.slice(0,3).filter(s =>
      typeof s?.url === 'string' && /^https:\/\/(sk|en)\.wikipedia\.org\/\?curid=[1-9]\d*$/.test(s.url) &&
      typeof s.title === 'string' && typeof s.excerpt === 'string' && s.excerpt.trim());
    if (!sources.length) throw Error();
    return 'Výňatky z Wikipédie • bez nezávislého overenia\n' +
      sources.map(s => s.title.slice(0,160) + '\n' + s.excerpt.slice(0,450) + '\n' + s.url).join('\n\n');
  } catch {
    return 'Výskum neviem doložiť zdrojmi. Skús to neskôr.';
  }
}

// Only closed-over capabilities cross the portal boundary. No generic fetch or database handle.
export function attachOwnerTools(scoped, env) {
  scoped.readBackgroundReport = () => backgroundReport(env.DB);
  scoped.readSystemReport = filter => systemReport(env,filter);
  scoped.searchEncyclopedia = topic => research(env.RESEARCHER_SERVICE,topic);
}
