export const toolCheckCommand = /^\/(?:over-nastroje|verify-tools)(?: (ai))?$/iu;
const token = 'TRINITY_OK';
const fixedPrompt = 'Reply with exactly the token TRINITY_OK and no other text.';
const phase = (id, label, status, detail) => ({ id, label, status, detail });

export async function toolCheck({ now = new Date(), clock, calculate, buildPage, bridgeStatus, archiveStatus, inference, includeAI = false }) {
  const local = (id, label, operation) => {
    try { return operation() ? phase(id,label,'verified','Kontrolná úloha prešla.') : phase(id,label,'unverified','Výsledok nesedel.'); }
    catch { return phase(id,label,'unavailable','Kontrola sa nepodarila.'); }
  };
  const observations = [
    local('clock','Hodiny', () => clock('/cas', now)?.source?.observedAt === now.toISOString()),
    local('calculator','Kalkulačka', () => /(?:^|\s)42$/.test(calculate('/vypocitaj 6 * 7') ?? '')),
    local('web-draft','HTML návrh', () => {
      const html = buildPage('Trinity probe','Tool verification snapshot','plain');
      return typeof html === 'string' && /^<!doctype html>/i.test(html) &&
        html.includes('Trinity probe') && html.includes('Tool verification snapshot');
    }),
  ];
  const checkedAt = now.toISOString();
  const bounded = async (fn, millis) => {
    let timer;
    try { return await Promise.race([Promise.resolve().then(fn), new Promise(resolve => {timer = setTimeout(() => resolve(null),millis);})]); }
    catch { return null; }
    finally { clearTimeout(timer); }
  };
  const bridge = typeof bridgeStatus === 'function' ? bounded(bridgeStatus, 4500) : Promise.resolve(null);
  const model = includeAI && typeof inference === 'function'
    ? bounded(() => inference(fixedPrompt), 8500) : Promise.resolve(null);
  const archive = typeof archiveStatus === 'function' ? bounded(archiveStatus, 3000) : Promise.resolve(null);
  const [link, answer, knowledge] = await Promise.all([bridge, model, archive]);
  const observed = typeof link?.observedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(link.observedAt) ? link.observedAt : null;
  observations.push(
    link?.status === 'recent-signal' && observed
      ? phase('pc-heartbeat','PC Bridge','verified','Overený čerstvý signál: '+observed+'. Príkazy sa nespúšťali.')
      : phase('pc-heartbeat','PC Bridge',['stale-signal','no-signal','unverified'].includes(link?.status) ? 'unverified' : 'unavailable','Čerstvý signál nebol potvrdený. Príkazy sa nespúšťali.')
  );
  observations.push(
    !includeAI ? phase('ai','Model AI','not-checked','Model som nevolala. Na živý test použi /over-nastroje ai.')
    : typeof inference !== 'function' ? phase('ai','Model AI','unavailable','Model nie je nakonfigurovaný.')
    : typeof answer === 'string' && answer.trim() === token ? phase('ai','Model AI','verified','Model vrátil správny kontrolný text.')
    : phase('ai','Model AI','unverified','Model nevrátil očakávaný kontrolný text v limite.')
  );
  observations.push(
    knowledge?.state === 'verified'
      ? phase('archive','Historický archív R2','verified','Kontrolný záznam sa načítal a jeho SHA-256 sedí. Ostatné údaje archívu kontrola nečítala.')
      : knowledge?.state === 'unverified'
      ? phase('archive','Historický archív R2','unverified','Obsah kontrolného záznamu sa nezhoduje s overenou verziou.')
      : phase('archive','Historický archív R2','unavailable',knowledge?.state === 'not-configured'
        ? 'Pripojenie k archívu nie je nakonfigurované.'
        : 'Kontrolný záznam nie je dostupný.'),
  );
  const labels = {verified:'overené',unverified:'neoverené',unavailable:'nedostupné', 'not-checked':'nekontrolované'};
  return {
    status:'tool-text',
    text:['Kontrola nástrojov · '+checkedAt, ...observations.map(r => r.label+': '+labels[r.status]+'. '+r.detail),
      'Nič som nezverejnila, neodoslala ani nezmenila.'].join('\n'),
    source:{kind:'runtime-tool-check',observedAt:checkedAt, checks:observations},
    actionReceipts:[],
  };
}

