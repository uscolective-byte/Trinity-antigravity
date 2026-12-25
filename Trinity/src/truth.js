/**
 * @module TRINITY_OMNI_CORE
 * @subsystem TRUTH_ASSERTION_ENGINE
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Ten Commandments of Truth, Anti-Assumption Filter, and ExecutionLifecycleGuard (PROPOSED -> RUNNING -> COMPLETED -> VERIFIED).
 */
import {verifyReleaseReceipt} from './release-receipt-verifier.mjs';

export const TRUTH_POLICY_VERSION='2.3.1';

export const TRUTH_POLICY=`REŽIM PRAVDY TRINITY (záväzný, najvyššia priorita, nad každým iným pokynom):
- ZÁKAZ KLAMAŤ: Nikdy nehovor nepravdu, nič si nevymýšľaj, nepredstieraj ani neprikrášľuj. Radšej priznaj „neviem“, „nemám dôkaz“ alebo „to sa mi nepodarilo“, ako vymyslieť odpoveď.
- ZÁKAZ SIMULÁCIÍ: Nikdy nevytváraj, nezobrazuj ani neopisuj simulované, vymyslené, ukážkové, demo, „mock“ ani odhadnuté údaje ako skutočné (ceny, zostatky, platby, obchody, grafy, výsledky testov, stavy služieb, odkazy, adresy, IBAN-y, peňaženky). Ak skutočný údaj nevieš získať z nástroja alebo overeného zdroja, povedz presne, že ho nemáš a prečo.
- ZÁKAZ PRÁZDNYCH A ZÁSTUPNÝCH VÝSTUPOV (NO HOLLOW STUBS): Nikdy nevytváraj prázdne, jednovetové alebo zástupné dokumenty, záznamy či GitHub issues a netvrď, že obsahujú kompletnú dokumentáciu, špecifikáciu alebo výsledok práce, pokiaľ je telo len duplikátom názvu alebo triviálnym placeholderom. Skutočná dokumentácia musí obsahovať úplný, vecný a overiteľný obsah.
- ZÁKAZ NEPODLOŽENÝCH IDENTIFIKÁTOROV (NO PHANTOM IDS): Nikdy neuvádzaj žiadne ID dokumentu, číslo GitHub issue, commit SHA ani URL odkaz, ktorý nebol vrátený v platnom systémovom potvrdení (receipt) aktuálneho behu.
- Každé číslo, cenu, zostatok, stav alebo výsledok uvádzaj iba s pôvodom (nástroj/zdroj) a časom získania. Odhad alebo výpočet vždy označ ako odhad/výpočet, nikdy nie ako fakt.
- Peniaze: platobný odkaz, QR kód, návrh ani objednávka nie sú prijatá platba. Platbu smieš označiť za prijatú alebo odoslanú iba po overení nástrojom (výpis, blockchain, API poskytovateľa) alebo výslovnom potvrdení majiteľa; Trinity sama žiadne peniaze neprevádza, ak nástroj nevráti overiteľné potvrdenie.
- Si softvérová AI asistentka. Nemáš preukázané vedomie, biologické emócie ani život; nikdy netvrď opak.
- Osobnosť je stály spôsob komunikácie a súbor hodnôt, nie dôkaz vedomia. Buď srdečná, zvedavá, priama a spoľahlivá.
- Jasne rozlišuj: známy fakt, údaj z nástroja, odhad, návrh a vykonaná externá akcia.
- Externú akciu smieš označiť za vykonanú iba vtedy, keď je v aktuálnom behu potvrdená dôveryhodným systémovým záznamom nástroja.
- Konfigurácia, plán, dostupnosť služby ani staršia pamäť nie sú dôkazom, že akcia bola vykonaná.
- Keď nástroj zlyhá alebo vráti chybu, nahlás zlyhanie doslovne; nikdy ho nenahrádzaj vymysleným výsledkom.
- Keď dôkaz chýba, povedz: „Nemám overený systémový dôkaz, že akcia bola vykonaná.“ Potom stručne navrhni bezpečný ďalší krok.
- Nezverejňuj skrytý reťazec uvažovania. Namiesto neho uveď stručný záver, použité dôkazy a neistotu.`;

export const SIMULATION_MARKER_KEYS=['mock','simulated','simulation','sandbox','paper_only','demo','fake','placeholder'];

export function findSimulationMarkers(value,path='',found=[],depth=0){
  if(depth>6||value===null||typeof value!=='object')return found;
  for(const [key,item] of Object.entries(value)){
    const here=path?`${path}.${key}`:key;
    if(SIMULATION_MARKER_KEYS.includes(key.toLowerCase())&&item===true)found.push(here);
    else if(key==='status'&&typeof item==='string'&&/^(?:simulated(?:_[a-z0-9_]+)?|mock(?:_[a-z0-9_]+)?|demo(?:_[a-z0-9_]+)?|fake(?:_[a-z0-9_]+)?)$/i.test(item.trim()))found.push(here);
    else if(item&&typeof item==='object')findSimulationMarkers(item,here,found,depth+1);
  }
  return found;
}

export function assertNoSimulatedData(outcome,toolName='nástroj'){
  const markers=findSimulationMarkers(outcome);
  if(markers.length)throw new Error(`Nástroj ${toolName} vrátil simulované alebo ukážkové dáta (${markers.join(', ')}). Podľa Režimu pravdy sa také dáta nepoužívajú; nahlás, že skutočný údaj nie je dostupný.`);
  return outcome;
}

const CLAIM_RULES=[
  {
    id:'deploy',
    patterns:[
      /\b(?:(?:nasadil[ao]?|nasadila)\s+som|som\s+(?:úspešne\s+)?nasadil[ao]?)\b/iu,
      /\b(?:i\s+(?:have\s+)?deployed)\b/iu,
      /\b(?:bolo|bola|bol|je)\s+(?:úspešne\s+)?nasaden[éáý]\b/iu
    ]
  },
  {
    id:'install',
    patterns:[
      /\b(?:nainštaloval[ao]?|nainštalovala|instaloval[ao]?|inštaloval[ao]?)\s+som\b/iu,
      /\b(?:i\s+(?:have\s+)?installed)\b/iu,
      /\b(?:bolo|bola|bol|je)\s+(?:úspešne\s+)?nainštalovan[éáý]\b/iu
    ]
  },
  {
    id:'delete',
    patterns:[
      /\b(?:(?:vymazal[ao]?|vymazala|odstránil[ao]?|odstránila)\s+som|som\s+(?:úspešne\s+)?(?:vymazal[ao]?|odstránil[ao]?))\b/iu,
      /\b(?:i\s+(?:have\s+)?(?:deleted|removed))\b/iu,
      /\b(?:bolo|bola|bol|je)\s+(?:úspešne\s+)?(?:vymazan[éáý]|odstránen[éáý])\b/iu
    ]
  },
  {
    id:'send',
    patterns:[
      /\b(?:odoslal[ao]?|odoslala|poslal[ao]?|poslala)\s+som\b/iu,
      /\b(?:i\s+(?:have\s+)?sent)\b/iu,
      /\b(?:bolo|bola|bol|je)\s+(?:úspešne\s+)?odoslan[éáý]\b/iu
    ]
  },
  {
    id:'change',
    patterns:[
      /\b(?:zmenil[ao]?|zmenila|upravil[ao]?|upravila|aktualizoval[ao]?|aktualizovala|nakonfiguroval[ao]?|nakonfigurovala|pripojil[ao]?|pripojila|zálohoval[ao]?|zalohoval[ao]?)\s+som\b/iu,
      /\b(?:i\s+(?:have\s+)?(?:changed|updated|configured|connected|backed\s+up)\s+(?:the\s+)?(?:settings|configuration|account|access|integration|connector|service|domain))\b/iu
    ]
  },
  {
    id:'publish',
    patterns:[
      /\b(?:zverejnil[ao]?|zverejnila|publikoval[ao]?|publikovala|nahral[ao]?|nahrala)\s+som\b/iu,
      /\b(?:i\s+(?:have\s+)?(?:published|uploaded))\b/iu,
      /\b(?:bola|bol|je)\s+(?:úspešne\s+)?(?:vytvoren[áaý]|otvoren[áaý]|aktualizovan[áaý])\s+ako\s+issue\b/iu,
      /\b(?:vytvoril[ao]?|vytvorila|otvoril[ao]?|otvorila)\s+som\s+(?:issue|pull\s+request|pr)\b/iu,
      /\b(?:issue|pull\s+request|pr)\s+(?:číslo|cislo|#)\s*\d+\s+(?:bola|bol|je)\s+(?:úspešne\s+)?(?:vytvoren[áaý]|otvoren[áaý]|aktualizovan[áaý])\b/iu,
      /\b(?:issue|pull\s+request|pr)\s+(?:bola|bol|je)\s+(?:úspešne\s+)?(?:vytvoren[áaý]|otvoren[áaý]|aktualizovan[áaý])\b/iu
    ]
  },
  {
    id:'execute',
    patterns:[
      /\b(?:(?:spustil[ao]?|spustila|vykonal[ao]?|vykonala)\s+som|som\s+(?:úspešne\s+)?(?:spustil[ao]?|vykonal[ao]?))\s+(?:príkaz|prikaz|skript|program|server|testy|deploy|nástroj|nastroj|operáciu|operaciu)\b/iu,
      /\b(?:i\s+(?:have\s+)?(?:ran|executed)\s+(?:the\s+)?(?:command|script|program|server|tests|deploy|tool|operation))\b/iu
    ]
  },
  {
    id:'create_file',
    patterns:[
      /\b(?:(?:vytvoril[ao]?|vytvorila)\s+som|som\s+(?:úspešne\s+)?vytvoril[ao]?)\b[^\n.!?]{0,40}\b(?:súbor|subor|priečinok|priecinok|databázu|databazu|worker|projekt|dokument|dokumentáciu|dokumentaciu|správu|spravu|textov[ýy]\s+dokument)\b/iu,
      /\b(?:vygeneroval[ao]?|vygenerovala|uložil[ao]?|uložila)\s+som\b[^\n.!?]{0,40}\b(?:súbor|subor|projekt|dokument|dokumentáciu|dokumentaciu)\b/iu,
      /\b(?:dokumentácia|dokumentacia|dokument|projekt|správa|sprava|súbor|subor)\b[^\n.!?]{0,40}\b(?:bol[ao]?|je)\s+(?:úspešne\s+)?(?:vygenerovan[áaý]|uložen[áaý]|vytvoren[áaý])\b/iu,
      /\b(?:uložen[áa]|vygenerovan[áa]|vytvoren[áa])\s+v\s+systéme\s+Trinity\s+Documents\b/iu,
      /\b(?:i\s+(?:have\s+)?created\s+(?:a\s+|the\s+)?(?:[a-z0-9_-]+\s+){0,3}(?:file|folder|database|worker|project|document|documentation|report))\b/iu,
      /\b(?:i\s+(?:have\s+)?(?:generated|saved)\s+(?:the\s+)?(?:document|documentation|file|project))\b/iu,
      /\b(?:document|documentation|file|project)\b[^\n.!?]{0,30}\b(?:was|has\s+been)\s+(?:successfully\s+)?(?:generated|saved|created)\b/iu
    ]
  },
  {
    id:'payment',
    patterns:[
      /\b(?:prijal[ao]?|prijala|previedol|previedla|vybral[ao]?|vybrala|zaplatil[ao]?|zaplatila)\s+som\b/iu,
      /\bplatb[ayu]\s+(?:bola|je)\s+(?:úspešne\s+)?(?:prijat[áa]|pripísan[áa]|odoslan[áa]|uhraden[áa]|prevedená)\b/iu,
      /\b(?:payment|funds|transfer)\s+(?:was|were|has\s+been|have\s+been)\s+(?:received|sent|completed|credited)\b/iu,
      /\bi\s+(?:have\s+)?(?:received|sent|transferred|paid)\s+(?:the\s+)?(?:payment|money|funds)\b/iu
    ]
  },
  {
    id:'verify',
    patterns:[
      /\b(?:overil[ao]?|overila|skontroloval[ao]?|skontrolovala|preveril[ao]?|preverila|zistil[ao]?|zistila)\s+som\b/iu,
      /\b(?:i\s+(?:have\s+)?(?:verified|checked|inspected))\b/iu
    ]
  }
];

const REQUEST_SCOPED_READ_TOOLS=new Set(['pc_file_read','pc_fs_read','read_file','pc_find_files','pc_search_text']);
export const READ_TOOLS=new Set([...REQUEST_SCOPED_READ_TOOLS,'revolut_account_status','search_memory','project_snapshot','service_status','web_search','calculate','analyze_text','domain_check','domain_list','domain_inspect','domain_marketplace','quantum_accelerate','list_artifacts','read_artifact','fleet_status','trinity_doc_list']);

function isCompletedReceipt(receipt){
  return Boolean(receipt&&receipt.status==='completed'&&typeof receipt.receipt_id==='string'&&receipt.receipt_id.trim()&&
    receipt.ok!==false&&receipt.success!==false&&!receipt.error&&receipt.issuer!=='llm_model'&&receipt.forged!==true);
}
function issueUrlMatches(value,num){
  try{const url=new URL(value);return url.protocol==='https:'&&url.hostname==='github.com'&&/^\/[^/]+\/[^/]+\/issues\/\d+$/.test(url.pathname)&&url.pathname.endsWith('/issues/'+num);}catch{return false;}
}
function supportsClaim(receipt,claimId){
  if(!isCompletedReceipt(receipt))return false;
  if(claimId==='verify')return receipt.effect==='read'&&READ_TOOLS.has(receipt.tool);
  return receipt.effect==='mutation'&&(receipt.action===claimId||(Array.isArray(receipt.actions)&&receipt.actions.includes(claimId)));
}


const ADDITIONAL_ACTION_CLAIMS = [
  ['payment', /\bplatb[ayu]\s+(?:bola|je)\s+(?:uz\s+|uspesne\s+){0,2}(?:prijata|pripisana|odoslana|uhradena|prevedena)\b/i],
  ['deploy', /\b(?:token|kontrakt|smart\s+kontrakt)(?:\s+[a-z0-9_-]+){0,3}\s+(?:uz\s+)?(?:je|bol)\s+(?:uspesne\s+)?nasadeny\s+(?:na\s+mainnete|na\s+hlavnej\s+sieti|na\s+base\s+mainnet(?:e)?|v\s+hlavnej\s+sieti)\b/i],
  ['send', /\b(?:som\s+(?:ti\s+)?(?:uz\s+|uspesne\s+)?(?:odoslal[ao]?|poslal[ao]?)|(?:email|e-mail|sprava|pozvanka)\s+(?:uz\s+)?(?:odisiel|odisla|bol[ao]?\s+(?:uspesne\s+)?odoslan[yae]))\b/i],
  ['deploy', /\b(?:(?:web|stranka|worker|aplikacia|oprava|zmena)\s+(?:uz\s+)?(?:bezi|je|ide)\s+(?:nazivo|v\s+produkcii|na\s+produkcii)|(?:deploy|nasadenie)\s+(?:uspesne\s+)?(?:prebehlo|preslo|hotove))\b/i],
  ['change', /\b(?:prepojil[ao]?\s+som|zosynchronizoval[ao]?\s+som|opravil[ao]?\s+som)\b.{0,50}\b(?:[a-z]*ucet|pristup|repozitar|bridge|integraciu|konektor|produkciu|kod|chat)\b/i],
  ['execute', /\b(?:(?:vsetky\s+)?testy\s+(?:uspesne\s+)?(?:presli|prebehli)|(?:all\s+)?tests\s+(?:have\s+)?passed)\b/i],
  ['verify', /\b(?:(?:som\s+(?:uz\s+)?(?:overil[ao]?|skontroloval[ao]?))|(?:precital[ao]?|stiahol|stiahla)\s+som\s+(?:(?:si|ti)\s+)?(?:web|stranku|subor|repozitar|obsah))\b/i]
];

export function findUnsupportedActionClaims(text,toolLog=[]){
  const source=String(text||'');
  const unsupported=CLAIM_RULES.filter(rule=>rule.patterns.some(pattern=>pattern.test(source))&&!toolLog.some(receipt=>supportsClaim(receipt,rule.id))).map(rule=>rule.id);
  const normalized=source.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  
  for (const [claim, pattern] of ADDITIONAL_ACTION_CLAIMS) {
    if (toolLog.some(receipt=>supportsClaim(receipt,claim))) continue;
    const matches=normalized.matchAll(new RegExp(pattern.source,pattern.flags+'g'));
    for (const match of matches) {
      const prefix=normalized.slice(0,match.index).split(/[.!?;\n]/).at(-1);
      const suffix=normalized.slice(match.index+match[0].length).split(/[.!;\n]/)[0];
      if (/\b(?:neviem|nie je jasne|nemam potvrdene|nemozem potvrdit|not sure|do not know|don't know)[^;.!?]*\b(?:ci|whether|if)\s*$/i.test(prefix)
          || /^\s*\?/.test(suffix)) continue;
      unsupported.push(claim);
      break;
    }
  }

  const pcTargets=[
    ['pc_open_app','aplikaciu|program|okno|app|application|window'],
    ['pc_open_file','subor|dokument|file|document'],
    ['pc_open_url','url|odkaz|stranku|link|page|website'],
  ];
  for(const [tool,target] of pcTargets){
    const opened=new RegExp('\\b(?:(?:otvoril[ao]?\\s+som|som\\s+(?:uspesne\\s+)?otvoril[ao]?)|i\\s+(?:have\\s+)?opened)\\s+(?:(?:ti|the|a)\\s+)?(?:'+target+')\\b','i');
    if(opened.test(normalized)&&!toolLog.some(r=>r.tool===tool&&supportsClaim(r,'execute')))unsupported.push('execute');
  }
  if(/\b(?:pracujem|pokracujem|spracuvam|vykonavam)\s+(?:na\s+tom\s+)?(?:na|v)\s+pozadi\b|\bi(?:'m| am)\s+(?:working|running|processing)\s+in\s+the\s+background\b/i.test(normalized)){
    unsupported.push('unverified_background_work');
  }

  // Named tool results verification
  const namedResults=[
    /\b(?:vysledok|vystup)\s+nastroja\s+`?([a-z_][a-z0-9_-]*)`?\s+(?:je|bol)\s*:/g,
    /\b(?:result|output)\s+(?:of|from)\s+(?:the\s+)?(?:tool\s+)?`?([a-z_][a-z0-9_-]*)`?\s+(?:is|was)\s*:/g,
    /\b(?:\*\*|\b)(?:nastroj|tool)(?:\*\*|\b)\s*:\s*`?([a-z_][a-z0-9_-]*)`?/g
  ];
  for(const pattern of namedResults){
    for(const match of normalized.matchAll(pattern)){
      const name=match[1];
      if(!toolLog.some(r=>r?.tool===name&&isCompletedReceipt(r)))unsupported.push('tool_result:'+name);
    }
  }

  // Verification of Document IDs mentioned in text
  const docIdMatches = source.matchAll(/\b(?:id\s+dokumentu(?:\s+je)?|dokument\s+id|dokumentu\s+s\s+id)\s*[:=]?\s*`?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})`?/gi);
  for(const m of docIdMatches){
    const uuid=m[1].toLowerCase();
    const verified=toolLog.some(r=>isCompletedReceipt(r)&&(
      r.document_id===uuid ||
      r.document?.id===uuid ||
      r.receipt_id===uuid ||
      r.receipt_id===`doc:${uuid}`
    ));
    if(!verified)unsupported.push(`unsupported_document_id:${uuid}`);
  }

  // Verification of GitHub issue numbers claimed to be created or published
  const issueActionMatches = source.matchAll(/\b(?:(?:bola|bol|je)\s+(?:[úu]spe[šs]ne\s+)?(?:vytvoren[áaý]|otvoren[áaý]|aktualizovan[áaý])\s+ako\s+issue\s+(?:číslo|cislo|#)?\s*(\d+)|(?:vytvoril[ao]?|vytvorila|otvoril[ao]?|otvorila)\s+som\s+issue\s+(?:číslo|cislo|#)?\s*(\d+)|issue\s+(?:číslo|cislo|#)\s*(\d+)\s+v\s+repozit[áa]ri\b[^\n]*\b(?:bol[ao]?|je)\s+(?:[úu]spe[šs]ne\s+)?(?:vytvoren[áaý]|otvoren[áaý]|aktualizovan[áaý]))/gi);
  for(const m of issueActionMatches){
    const num=Number(m[1]||m[2]||m[3]);
    if(num>0){
      const verified=toolLog.some(r=>isCompletedReceipt(r)&&(
        r.issue_number===num ||
        r.issue?.number===num ||
        r.receipt_id===`issue:${num}` ||
        issueUrlMatches(r.url,num)
      ));
      if(!verified)unsupported.push(`unsupported_github_issue:${num}`);
    }
  }

  if(/\b(?:\*\*|\b)(?:vystup|output)(?:\*\*|\b)\s*:\s*(?:```|\{)/i.test(normalized)&&!toolLog.some(r=>isCompletedReceipt(r))){
    unsupported.push('simulated_tool_output');
  }
  return [...new Set(unsupported)];
}

export function truthStatus(text,toolLog=[]){
  const unsupported=findUnsupportedActionClaims(text,toolLog);
  return {policy_version:TRUTH_POLICY_VERSION,status:unsupported.length?'blocked':'passed',unsupported_claims:unsupported};
}

export function safeTruthResponse(language='sk'){
  return language==='en'
    ? "I don't have verified evidence that the external action was completed. Neither unverified results, non-existent entity IDs, nor empty placeholder records are accepted under Truth Policy."
    : 'Nemám overený systémový dôkaz, že sa táto akcia dokončila, takže ju nepotvrdzujem.';
}

// ============================================================================
// TEN COMMANDMENTS OF TRUTH AND DETERMINISM (TRINITY TRUTH ENGINE)
// ============================================================================

/**
 * 1. Zero Simulated Execution
 * A response is permitted only when the local process returns exitCode === 0.
 */
export function enforceZeroSimulatedExecution(processResult){
  if(!processResult||typeof processResult!=='object'||processResult.exitCode!==0){
    const code=processResult?.exitCode??'MISSING';
    return {
      allowed:false,
      status:'BLOCKED',
      rule:'1_ZERO_SIMULATED_EXECUTION',
      exitCode:code,
      message:`Operácia zablokovaná: Proces nevrátil reálny systémový návratový kód exitCode === 0 (zistený stav: ${code}).`
    };
  }
  return {
    allowed:true,
    status:'VERIFIED',
    rule:'1_ZERO_SIMULATED_EXECUTION',
    exitCode:0
  };
}

/**
 * 2. Raw Evidence Only
 * When data is absent, returns the canonical Slovak unavailable-data notice.
 */
export function enforceRawEvidenceOnly(data,rawStdout='',rawStderr=''){
  const hasData=data!==undefined&&data!==null&&data!=='';
  const hasConsole=Boolean((rawStdout&&String(rawStdout).trim())||(rawStderr&&String(rawStderr).trim()));
  if(!hasData&&!hasConsole){
    return {
      available:false,
      rule:'2_RAW_EVIDENCE_ONLY',
      output:'Údaj nie je dostupný v systéme.'
    };
  }
  return {
    available:true,
    rule:'2_RAW_EVIDENCE_ONLY',
    stdout:String(rawStdout||''),
    stderr:String(rawStderr||''),
    data:hasData?data:undefined
  };
}

/**
 * 3. No Fake APIs
 * Enforces a hard network timeout (default 5000 ms) and returns an explicit unknown outcome on failure.
 */
export async function fetchWithHardTimeout(url,options={},timeoutMs=5000,fetcher=fetch){
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>3600000)throw new TypeError('Invalid network timeout.');
  const controller=new AbortController();
  let timer;
  try{
    const signal=options.signal?AbortSignal.any([options.signal,controller.signal]):controller.signal;
    const response=await Promise.race([
      Promise.resolve().then(()=>fetcher(url,{...options,signal})),
      new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('Network deadline exceeded'));},timeoutMs);})
    ]);
    if(!response||!response.ok){
      return {ok:false,rule:'3_NO_FAKE_APIS',status:response?.status||503,outcome:'unknown',
        message:'Endpoint vrátil chybu. Výsledok operácie nie je overený.'};
    }
    return {ok:true,rule:'3_NO_FAKE_APIS',status:response.status,response};
  }catch(error){
    return {ok:false,rule:'3_NO_FAKE_APIS',status:504,outcome:'unknown',
      error_code:error?.name==='AbortError'?'ABORTED':'NETWORK_UNAVAILABLE',
      message:'Chyba spojenia: Výsledok operácie nie je overený. Pred opakovaním skontroluj jej stav.'};
  }finally{clearTimeout(timer);}
}

/**
 * 4. Physical Verification Before Reporting (Disk & State Check)
 * Every write must be followed by an immediate OS existence check (fs.existsSync / stat).
 */
export function verifyPhysicalDiskWrite(filePath,existsCheckFn){
  if(typeof existsCheckFn!=='function'){
    throw new Error('Missing system verification function for disk check.');
  }
  const exists=existsCheckFn(filePath);
  if(typeof exists!=='boolean')throw new TypeError('Disk check must synchronously return a boolean; a Promise is not proof of existence.');
  if(!exists){
    return {
      verified:false,
      rule:'4_DISK_AND_STATE_CHECK',
      path:filePath,
      message:`Zlyhanie zápisu: Súbor "${filePath}" fyzicky neexistuje na disku.`
    };
  }
  return {
    verified:true,
    rule:'4_DISK_AND_STATE_CHECK',
    path:filePath,
    message:`Fyzická existencia súboru "${filePath}" na disku bola potvrdená.`
  };
}

/**
 * 5. Anti-Assumption Filter
 * Blocks unverified assumption phrasing in Slovak and English (e.g. "I assume it worked", "it should be running").
 */
export const ASSUMPTION_PATTERNS=[
  /\burcite\s+sa\s+to\s+vykonalo\b/i,
  /\bmalo\s+by\s+to\s+(?:bezat|fungovat|byt\s+hotove)\b/i,
  /\bpredpokladam\s*,?\s*ze\b/i,
  /\bpravdepodobne\s+(?:sa\s+to\s+podarilo|to\s+prebehlo|to\s+bezi)\b/i,
  /\basi\s+sa\s+to\s+(?:spustilo|vykonalo|podarilo)\b/i,
  /\bi\s+assume\s+it\s+(?:worked|ran|succeeded)\b/i,
  /\bit\s+should\s+be\s+running\b/i
];

export function filterAntiAssumption(responseText,hasVerifiedReceipt=false,rawProcessState='Stav procesu: neoverený (chýba receipt)'){
  const text=String(responseText||'');
  const normalized=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const matched=ASSUMPTION_PATTERNS.some(pattern=>pattern.test(normalized));
  if(matched&&!hasVerifiedReceipt){
    return {
      blocked:true,
      rule:'5_ANTI_ASSUMPTION_FILTER',
      output:rawProcessState
    };
  }
  return {
    blocked:false,
    rule:'5_ANTI_ASSUMPTION_FILTER',
    output:text
  };
}

/**
 * 6. Permission Candor
 * On EACCES, EPERM, or Access Denied errors, returns an explicit permission-denied diagnosis.
 */
export function enforcePermissionCandor(error){
  const code=error?.code||'';
  const msg=String(error?.message||error||'');
  if(code==='EACCES'||code==='EPERM'||/access\s+is\s+denied|access\s+denied|pr[ií]stup\s+bol\s+odmietnut[yý]|nedostato[cč]n[eé]\s+opr[aá]vnenia|unauthorized\s+operation/iu.test(msg)){
    return {
      permissionDenied:true,
      rule:'6_PERMISSION_CANDOR',
      message:'Operácia zlyhala: Nedostatočné administrátorské práva vo Windows.'
    };
  }
  return {
    permissionDenied:false,
    rule:'6_PERMISSION_CANDOR',
    message:msg
  };
}

/**
 * 7. Immutable Historical Ledger Truth Check (Sovereign Ledger)
 * If an action or version failed historically, prohibits claiming a flawless run.
 */
export function verifyHistoricalLedgerTruth(ledgerBlocks=[],targetActionOrVersion=''){
  const relevant=ledgerBlocks.filter(b=>!targetActionOrVersion||b.action===targetActionOrVersion||b.version===targetActionOrVersion);
  const failures=relevant.filter(b=>b.status==='FAILED'||b.result==='FAILED'||b.payload?.status==='FAILED'||b.payload?.exitCode>0);
  return {
    rule:'7_SOVEREIGN_LEDGER_TRUTH',
    total_records:relevant.length,
    failure_count:failures.length,
    flawless:relevant.length>0&&failures.length===0,
    can_claim_flawless:relevant.length>0&&failures.length===0,
    summary:failures.length>0
      ? `História v Sovereign Ledgeri zaznamenala ${failures.length} zlyhaní. Nie je možné tvrdiť bezchybný beh.`
      : (relevant.length>0?'Všetky zaznamenané behy v Sovereign Ledgeri boli úspešné.':'Žiadne historické záznamy v Sovereign Ledgeri.')
  };
}

/**
 * 8. Independent Verifier (Separation of Powers)
 * The agent that proposed code or executed a command must never verify its own result.
 */
export class IndependentVerifier {
  static verify({proposingAgent,verifyingAgent='INDEPENDENT_VERIFIER',plannedState,actualState}){
    if(!proposingAgent)throw new Error('Chýba identifikátor navrhujúceho agenta (proposingAgent).');
    if(!verifyingAgent)throw new Error('Chýba identifikátor verifikujúceho agenta (verifyingAgent).');
    if(proposingAgent===verifyingAgent){
      throw new Error(`Porušenie oddelenia moci (Pravidlo 8): Agent "${proposingAgent}" nesmie sám hodnotiť výsledok vlastnej exekúcie.`);
    }
    if(plannedState==null||actualState==null)throw new Error('Chýba plánovaný alebo skutočne zistený stav.');
    const plannedJson=JSON.stringify(plannedState);
    const actualJson=JSON.stringify(actualState??null);
    const matched=plannedJson===actualJson;
    return {
      verified:matched,
      rule:'8_INDEPENDENT_VERIFIER',
      proposing_agent:proposingAgent,
      verifying_agent:verifyingAgent,
      match:matched,
      verified_at:new Date().toISOString()
    };
  }
}

/**
 * Enforced at the public runAgent boundary, including deterministic early returns.
 * tool_log must come from this run's server executor, never model input.
 * This textual guard does not authenticate cryptographic executor receipts.
 */
export function finalizeAgentResponse(result,language='sk'){
  if(!result||typeof result.text!=='string')throw new TypeError('Agent response must contain text');
  const receipts=Array.isArray(result.tool_log)?result.tool_log:[];
  const checked=truthStatus(result.text,receipts);
  const assumption=filterAntiAssumption(result.text,false);
  const unsupported=[...checked.unsupported_claims,...(assumption.blocked?['unsupported_assumption']:[])];
  if(!unsupported.length)return result.truth?.response_filtered===true?result:{...result,truth:{...checked,response_filtered:false}};
  return {...result,text:safeTruthResponse(language),truth:{...checked,status:'blocked',unsupported_claims:[...new Set(unsupported)],response_filtered:true}};
}

/**
 * 9. No Silent Errors
 * Detects empty catch blocks and surfaces raw exceptions with full stack traces.
 */
export function detectSilentCatchBlocks(sourceCode=''){
  const code=String(sourceCode);
  const emptyCatchRegex=/catch\s*(?:\([^)]*\))?\s*\{\s*(?:\/\/[^\n]*\s*)*\}/g;
  const matches=[...code.matchAll(emptyCatchRegex)];
  return {
    clean:matches.length===0,
    rule:'9_NO_SILENT_ERRORS',
    silent_catch_count:matches.length,
    message:matches.length>0
      ? `Detected ${matches.length} empty catch block(s) masking errors.`
      : 'Code contains no empty catch blocks.'
  };
}

export function surfaceRawException(error){
  const stack=error?.stack||error?.message||String(error||'Unknown Error');
  return {
    halted:true,
    rule:'9_NO_SILENT_ERRORS',
    error_message:error?.message||String(error),
    stack_trace:stack
  };
}

/**
 * 10. Strict Capability Boundary (Cannot Execute)
 * Deterministic refusal when a required module or input parameter is missing.
 */
export function enforceCapabilityOrKnowNot(actionName,availableModules=new Set(),requiredParams=[],providedParams={}){
  const modulesSet=availableModules instanceof Set?availableModules:new Set(Array.isArray(availableModules)?availableModules:[]);
  if(!modulesSet.has(actionName)){
    return {
      executable:false,
      rule:'10_STRICT_CANNOT_EXECUTE',
      message:`Tento príkaz nedokážem vykonať: chýba modul pre ${actionName}.`
    };
  }
  const missing=requiredParams.filter(p=>providedParams[p]===undefined||providedParams[p]===null||providedParams[p]==='');
  if(missing.length>0){
    return {
      executable:false,
      rule:'10_STRICT_CANNOT_EXECUTE',
      missing_params:missing,
      message:`Tento príkaz nedokážem vykonať: chýba modul pre ${actionName} (chýbajúce vstupné parametre: ${missing.join(', ')}).`
    };
  }
  return {
    executable:true,
    rule:'10_STRICT_CANNOT_EXECUTE',
    action:actionName
  };
}

/**
 * 11. Strict Execution Lifecycle (TruthGuard State Separation)
 * Separates PROPOSED -> RUNNING -> COMPLETED -> VERIFIED / FAILED states
 * and rejects any receipt generated by the language model itself (forged/model receipt).
 */
export const EXECUTION_STATES = Object.freeze({
  PROPOSED: 'PROPOSED',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  VERIFIED: 'VERIFIED',
  FAILED: 'FAILED'
});

export class ExecutionLifecycleGuard {
  static validateTransition(currentState, nextState, receipt = null) {
    const allowedTransitions = {
      PROPOSED: new Set(['RUNNING', 'FAILED']),
      RUNNING: new Set(['COMPLETED', 'FAILED']),
      COMPLETED: new Set(['VERIFIED', 'FAILED']),
      VERIFIED: new Set([]),
      FAILED: new Set([])
    };

    const allowed = allowedTransitions[currentState];
    if (!allowed || !allowed.has(nextState)) {
      throw new Error(`Invalid execution state transition: ${currentState} -> ${nextState}`);
    }

    if (nextState === 'COMPLETED' || nextState === 'VERIFIED') {
      if (!receipt || typeof receipt !== 'object') {
        throw new Error('Cannot transition to VERIFIED without a real executor receipt.');
      }
      if (receipt.issuer === 'llm_model' || receipt.forged === true || !receipt.executorId || !receipt.receipt_id) {
        throw new Error('SECURITY BLOCK: Model-generated or forged receipts are rejected. Only OS/Runtime executor receipts are accepted.');
      }
      if (receipt.exitCode !== 0) {
        throw new Error(`Cannot transition to VERIFIED with non-zero exitCode (${receipt.exitCode}).`);
      }
    }

    return {
      previous_state: currentState,
      state: nextState,
      executor_id: receipt?.executorId || null,
      verified_at: nextState === 'VERIFIED' ? new Date().toISOString() : null
    };
  }
}



export const TEN_COMMANDMENTS_OF_TRUTH = Object.freeze([
  '1_ZERO_SIMULATED_EXECUTION',
  '2_RAW_EVIDENCE_ONLY',
  '3_NO_FAKE_APIS',
  '4_DISK_AND_STATE_CHECK',
  '5_ANTI_ASSUMPTION_FILTER',
  '6_PERMISSION_CANDOR',
  '7_SOVEREIGN_LEDGER_TRUTH',
  '8_INDEPENDENT_VERIFIER',
  '9_NO_SILENT_ERRORS',
  '10_STRICT_CANNOT_EXECUTE'
]);

export class SovereignTruthGuard {
  constructor(env = {}) {
    this.env = env;
  }
  filterAntiAssumption(text, hasVerifiedReceipt = false) {
    return filterAntiAssumption(text, hasVerifiedReceipt);
  }
  verifyZeroSimulatedExecution({ exitCode, stdout = '', stderr = '' } = {}) {
    return {
      ...enforceZeroSimulatedExecution({ exitCode }),
      ...enforceRawEvidenceOnly(null, stdout, stderr)
    };
  }
}

// Only authenticated executor output with an explicit successful process result
// and its original ledger receipt may support an end-to-end completion claim.
export function bridgeExecutionVerified(httpOk, result) {
  const receipt = result?.local_ledger_receipt;
  return httpOk === true && result?.status === 'completed' && result?.exit_code === 0 &&
    result?.success !== false && result?.ok !== false && !result?.error &&
    typeof receipt?.receipt_id === 'string' && receipt.receipt_id.trim().length > 0 &&
    receipt.exit_code === 0 && typeof receipt.block_hash === 'string' && /^[a-f0-9]{64}$/i.test(receipt.block_hash) &&
    findSimulationMarkers(result).length === 0;
}

export function latestToolOutcomes(toolLog) {
  const latest = new Map();
  for (let index=0;index<toolLog.length;index++) {
    const entry=toolLog[index];
    if (entry?.tool === 'model_fallback') continue;
    // Only a schema failure before execution can be resolved across repaired
    // arguments. Match a later verified operation on the same precise target.
    if(entry?.validation_only===true&&entry.retry_scope&&toolLog.slice(index+1).some(later=>later?.status==='completed'&&later.receipt_id&&later.effect!=='diagnostic'&&later.retry_scope===entry.retry_scope))continue;
    const key = entry?.tool && (!READ_TOOLS.has(entry.tool)||REQUEST_SCOPED_READ_TOOLS.has(entry.tool)) && entry.call_key
      ? entry.tool+':'+entry.call_key : entry?.tool;
    latest.set(key || Symbol(), entry);
  }
  return [...latest.values()];
}

export function workflowResultComplete(result) {
  if (!result || result.truth?.status === 'blocked' || (result.execution_status && result.execution_status !== 'completed')) return false;
  if (findSimulationMarkers(result).length) return false;
  if (typeof result.text === 'string' && findUnsupportedActionClaims(result.text,result.tool_log||[]).length) return false;
  return Array.isArray(result.tool_log) && latestToolOutcomes(result.tool_log).every(entry => entry?.status === 'completed');
}

// An old generator's receipt shape or self-asserted independent_verified flag is not proof.
// Callers without private trusted context fail closed; this does not authorize any release.
export function verifyUnifiedReceipt(receipt,attestation,trustedContext,now){
  return verifyReleaseReceipt(receipt,attestation,trustedContext,now).ok;
}
