// Shared parser: the browser chooses a route, the Worker independently checks it.
// Keep this function self-contained: it is also serialized into the browser client.
export function resolveWebIntent(input) {
  if (typeof input !== 'string' || input.length > 700) return null;
  const text = input.trim();
  if (/[\r\n]/.test(text)) return null;
  const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase().replace(/^trinity[, ]+/, '').replace(/[.?!]+$/, '').trim();
  if (/^(?:\/trinity-commit|co sa naposledy zmenilo (?:v|na) trinity(?: ai)?|aky je posledny commit (?:v|na) trinity(?: ai)?|ukaz(?: mi)? posledny commit (?:v|na) trinity(?: ai)?)$/.test(normalized)) {
    return { kind: 'trinity-latest' };
  }
  const command = /^\/(repo|precitaj)(?:[ \t]+(.*))?$/i.exec(text);
  if (command) return {kind:command[1].toLowerCase()==='repo'?'repo':'page',argument:command[2]||''};
  const page = /^(?:trinity[, ]+)?pre[čc][íi]taj(?: (?:t[uú]to |t[uú] |mi )?(?:str[aá]nku|dokument[aá]ciu))?[ \t]+(https:\/\/[^\s]+)$/iu.exec(text);
  if (page) return {kind:'page',argument:page[1]};
  const repo = /^(?:trinity[, ]+)?(?:pozri(?: sa na)?|over|pre[čc][íi]taj) (?:verejn[ýy] )?(?:github |repozit[aá]r )+([a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+)$/iu.exec(text);
  return repo ? {kind:'repo',argument:repo[1]} : null;
}
