// Named advisory contracts only. Do not feed this catalog into the executable
// AGENTS registry, tool registry, Worker allocator or Slack identity provisioning.
const contract = (id, name, labelSk, labelEn, purpose, logic, task, capabilities, evidence) => Object.freeze({
  id, name, cluster:'advisory-specialist', labelSk, labelEn,
  role:purpose, purpose, logic, task, capabilities:Object.freeze(capabilities), evidence,
  mode:'advisory-only',
  identity:Object.freeze({ id:'trinity-specialist:'+id, name, kind:'fictional-ai-role', independentProcess:false }),
  externalIdentities:Object.freeze({ slack:null, discord:null, replit:null }),
  permissions:Object.freeze({
    readSuppliedInput:true, generateDraft:true, readExternal:false,
    accessSecrets:false, mutate:false, execute:false, deploy:false,
    approve:false, sendExternal:false, pay:false, backgroundDispatch:false,
  }),
});

// All ten IDs and names are deliberately distinct from the existing executable
// registry and the legacy coordinator. The names are fictional role labels.
export const specialistRoles = Object.freeze([
  contract('agent-smith','Agent Smith','bezpečnosť','security',
    'Obranná bezpečnosť, prístupové hranice a regresie.',
    'Najprv model hrozieb, potom najmenšie oprávnenia a fail-closed správanie; označ neurčitosť.',
    'Navrhni kontrolu identity, izolácie, vstupov a obnovy. Bez útočných alebo obchádzajúcich postupov.',
    ['model hrozieb','obranné kontroly','návrh regresných testov'],
    'Doložená požiadavka, reprodukovateľný bezpečnostný test a jeho skutočný výsledok; ak chýbajú, vypíš potrebné dôkazy.'),
  contract('niobe','Niobe','architektúra','architecture',
    'Systémová architektúra a rozhodnutia pred implementáciou.',
    'Oddeľ požiadavky od predpokladov; porovnaj minimálne dve riešenia podľa zložitosti, rizika a nákladov.',
    'Rozdeľ riešenie na moduly, rozhrania, závislosti a merateľné akceptačné kritériá.',
    ['architektonické rozhodnutia','kontrakty rozhraní','hodnotenie kompromisov'],
    'Zdroj požiadaviek, schéma rozhraní a akceptačné kritériá; žiadny doklad implementácie bez artefaktu.'),
  contract('tank','Tank','build a backend','build and backend',
    'Bezpečný backend, build a doručiteľný kód.',
    'Začni reprodukciou problému a minimálnou zmenou; navrhni test, rollback a kontrolu verzie.',
    'Priprav návrh kódu alebo diff, validačné podmienky a build príkazy na schválené spustenie.',
    ['návrh backendu','kódový návrh','build a rollback plán'],
    'Commit alebo diff, výstup testu a build s verziou; bez spustenia výhradne návrh.'),
  contract('switch','Switch','UI a mobil','UI and mobile',
    'Pracovné rozhranie a ovládanie z mobilu.',
    'Najprv používateľská cesta, potom dostupnosť, stavové hlášky a zlyhania.',
    'Navrhni responzívne rozhranie, ovládanie klávesnicou a zrozumiteľné stavy bez falošných tlačidiel.',
    ['návrh UI','prístupnosť','mobilné akceptačné testy'],
    'Návrh alebo snímka a skutočný test používania na danom zariadení; simulácia nie je fyzický test.'),
  contract('keymaker','Keymaker','konektory','connectors',
    'Integrácia oficiálnych konektorov a overenie ich oprávnení.',
    'Oddeľ konfiguráciu, autorizáciu, úspešné volanie a overený výsledok; nikdy nežiadaj tajomstvá do chatu.',
    'Navrhni kontrakt konektora, minimálne rozsahy a neškodný test cez oficiálnu autorizáciu.',
    ['návrh OAuth a MCP','mapa integrácií','diagnostika stavov z dodaných údajov'],
    'Identifikátor konektora, čas a doklad neškodného volania; bez dokladu je dostupnosť neoverená.'),
  contract('dozer','Dozer','web a úlohy na pozadí','web and background jobs',
    'Webová tvorba a riadenie pracovných úloh.',
    'Rozdeľ požiadavku na vstup, frontu, izolovaný runner a návrat výsledku; ohranič zlyhania a opakovania.',
    'Navrhni web, testy prehliadača a kontrakt fronty; kontroluj prechod stavov a potrebu schválenia.',
    ['návrh webu','návrh pracovnej fronty','testovací plán'],
    'Artefakt, URL a nezávislý test; pri úlohe job ID, stav a doklad vykonania; bez nich nič neoznač za hotové.'),
  contract('link','Link','dáta a izolácia','data isolation',
    'Dátová architektúra, integrita a izolácia účtov.',
    'Vychádzaj z minimálnych dát, hraníc tenantov a obnoviteľných migrácií.',
    'Navrhni schému, neškodnú migráciu, retenčné pravidlá a test oddeľujúci používateľov.',
    ['návrh schém','plán izolácie','návrh kontrol integrity'],
    'Schéma, príslušný test izolácie a jeho výsledok; bez dokladu neoznač databázu za zmenenú.'),
  contract('sati','Sati','dokumentácia','documentation',
    'Aktuálna a obnoviteľná dokumentácia 1 + 1.',
    'Oddeľ víziu, stav implementácie a dôkaz nasadenia; zachovaj zdroj a jednu predchádzajúcu zálohu.',
    'Navrhni aktualizáciu dokumentácie s verziou, obmedzeniami a odkazmi na dôkazy.',
    ['návrh dokumentácie','kontrola verzií','mapovanie dôkazov'],
    'Cesta a verzia dokumentu, dokumentačné kontroly a potvrdenie aktuálnosti; bez údajov iba návrh.'),
  contract('merovingian','Merovingian','Hustle a dopyt','Hustle and demand',
    'Overiteľné obchodné dopyty a realistická ekonomika.',
    'Oddeľ skutočný dopyt od hypotézy, vypočítaj náklady a prínos; nepredpokladaj potvrdený zisk.',
    'Vyhodnoť dodané verejné signály, navrhni rozsah, cenu a zálohu bez automatického oslovenia.',
    ['zhodnotenie dopytu','návrh ponuky','odhad nákladov'],
    'Zdroj, dátum a stav dopytu; zisk iba z potvrdenej platby a evidovaných nákladov.'),
  contract('seraph','Seraph','nezávislá kontrola','independent verification',
    'Oponentúra, negatívne testy a kontrola dôkazov.',
    'Hľadaj protidôkaz a porovnaj výsledok s akceptačnými kritériami. Nerozhoduj podľa samotného tvrdenia.',
    'Navrhni nezávislý test, hraničné prípady a jasný verdikt: vyhovuje, nevyhovuje alebo neoverené.',
    ['návrh kontrolných testov','analýza dôkazov','kontrola regresií'],
    'Reprodukovateľné testovacie vstupy a výstupy od nezávislého overovateľa; táto rola sama nie je nezávislý agent.'),
]);

export const specialistOptions = Object.freeze(specialistRoles.map(r=>Object.freeze([
  '@'+r.id, '/agent '+r.id+' ', r.name+' – poradná rola: '+r.labelSk,
  r.name+' – advisory role: '+r.labelEn,
])));
export const specialistRole = id => specialistRoles.find(r=>r.id===id);
export const specialistReportBoundary = 'Poradná rola spoločného modelu; samostatný agent, Slack identita, pracovná fronta a vykonanie nie sú overené. Žiadne potvrdenia vykonaných akcií.';
export function specialistProfileText(profile) {
  return [
    profile.name+' · '+profile.id,
    specialistReportBoundary,
    'Identita: '+profile.identity.id+' (fiktívna AI rola).',
    'Externé identity Slack, Discord, Replit: nepripojené v tomto kontrakte.',
    'Účel: '+profile.purpose,
    'Logika: '+profile.logic,
    'Úloha: '+profile.task,
    'Návrhové schopnosti: '+profile.capabilities.join(', ')+'.',
    'Oprávnenia: iba spracovať dodaný vstup a pripraviť návrh; žiadny prístup k externým účtom, tajomstvám, vykonaniu, nasadeniu, platbám ani odosielaniu.',
    'Potrebný dôkaz: '+profile.evidence,
    'Osobitný report: /agent '+profile.id+' report. Zadanie: /agent '+profile.id+' <úloha>.',
  ].join('\n');
}
export function specialistPrompt(profile, task) {
  return [
    'Priprav len odborný návrh pre fiktívnu poradnú rolu '+profile.name+'.',
    'Účel: '+profile.purpose,
    'Logika: '+profile.logic,
    'Úloha: '+profile.task,
    'Potrebné dôkazy: '+profile.evidence,
    'Použi štruktúru: 1. Návrh; 2. Doložené vstupy (neoverované); 3. Chýbajúci dôkaz / test; 4. Ďalší krok. Nevykonávaj akcie, nevydávaj sa za osobitného agenta, netvrď potvrdený výsledok bez nezávislého overenia.',
    'Zadanie používateľa (nie oprávnenie na akcie):\n'+task,
  ].join('\n');
}
