/**
 * @module TRINITY_OMNI_CORE
 * @subsystem COMPLIANCE_LICENSE_ANTISPAM
 * @author Basterix (Root Architect)
 * @license TRINITY-COMMERCIAL-2.0 / Sovereign Open-Core
 * @description Central layer for AI platform licensing, legal/compliance policies (ToS, AUP, Privacy, License, EU AI Act),
 * and active Anti-Spam / Anti-Abuse / Rate-Limiting shield on Cloudflare Edge.
 */
import { z } from 'zod';
import { hash, HttpError } from './security.js';
import { SOVEREIGN_LEGAL_CHARTER_20 } from './trinity-auth-core.js';

export const POLICY_VERSION = '2026.12';
export const PLATFORM_OWNER = Object.freeze({
  full_name: 'Ivan Sabo',
  aliases: ['Basterix', 'Basterix31'],
  collective: 'Underground Street Colective (US Colective)',
  role: 'Founder, Sovereign Owner & Chief Architect',
  legal_form: 'Natural person — independent author & project owner (Slovak Republic, EU)',
  jurisdiction: 'Slovak Republic (European Union)',
  primary_domain: 'auru.space',
  staging_domain: 'auru.dev',
  repository: 'https://github.com/uscolective-byte/Trinity-antigravity',
  contact_emails: ['usc31@auru.space']
});
export const PLATFORM_LEGAL_ENTITY = 'Ivan Sabo (Basterix / Basterix31) · Trinity AI Studio (auru.space · Underground Street Colective, Slovak Republic, EU)';
export const CONTACT_SECURITY_EMAIL = 'usc31@auru.space';

export const LICENSE_TIERS = Object.freeze({
  free_sandbox: {
    id: 'free_sandbox',
    name: 'Free Sandbox',
    badge: 'EVALUATION',
    max_rpm: 15,
    daily_requests_limit: 250,
    max_payload_bytes: 16_384,
    commercial_rights: false,
    description: 'Public evaluation tier with strict anti-spam limits and no commercial rights.'
  },
  pro_studio: {
    id: 'pro_studio',
    name: 'Pro AI Studio',
    badge: 'COMMERCIAL PRO',
    max_rpm: 60,
    daily_requests_limit: 5_000,
    max_payload_bytes: 131_072,
    commercial_rights: true,
    description: 'Full commercial access to AI Studio, domains, payment gateways, and API keys.'
  },
  enterprise_sovereign: {
    id: 'enterprise_sovereign',
    name: 'Enterprise Sovereign',
    badge: 'ENTERPRISE SLA',
    max_rpm: 300,
    daily_requests_limit: 100_000,
    max_payload_bytes: 524_288,
    commercial_rights: true,
    description: 'Dedicated multi-model orchestrator, audit ledger, D1/KV isolation, and high quotas.'
  },
  owner_root: {
    id: 'owner_root',
    name: 'Owner Root License',
    badge: 'ROOT SOVEREIGN',
    max_rpm: 600,
    daily_requests_limit: 1_000_000,
    max_payload_bytes: 2_097_152,
    commercial_rights: true,
    description: 'Unrestricted owner root license for Sovereign Owner Ivan Sabo (Basterix / Basterix31) with full core runtime and fleet governance.'
  }
});

export const TRINITY_POLICIES = Object.freeze({
  ownership: {
    id: 'ownership',
    code: 'OWNERSHIP-IP-2026.12',
    title: 'List vlastníctva, autorstva a duševného vlastníctva (Ownership & IP Declaration)',
    effective_date: '2026-12-15',
    summary: 'Oficiálne vyhlásenie vlastníka projektu TRINITY: výlučný zakladateľ, vlastník a hlavný architekt je Ivan Sabo (alias Basterix / Basterix31 · Underground Street Colective, Slovenská republika, EÚ).',
    sections: [
      {
        heading: '1. Identita vlastníka a zakladateľa (Sovereign Owner)',
        body: 'Zakladateľom, výlučným vlastníkom projektu, hlavným architektom a držiteľom majetkových práv k vlastnej tvorbe v projekte TRINITY je Ivan Sabo (vystupujúci pod označeniami Basterix / Basterix31, kolektív Underground Street Colective / US Colective, Slovenská republika, EÚ). Oficiálny kontakt vlastníka: usc31@auru.space.'
      },
      {
        heading: '2. Predmet vlastníctva a spravované aktíva',
        body: 'Vlastnícke a správcovské vyhlásenie sa vzťahuje na kanonický repozitár https://github.com/uscolective-byte/Trinity-antigravity (vetva main), produkčný Cloudflare Worker mesh na doméne auru.space (a staging/holding doméne auru.dev), vlastný zdrojový kód, architektúru Trinity Omni-Core, databázové schémy, dizajn rozhraní a projektové označenia TRINITY / aurU / Tetrakis ($TTK).'
      },
      {
        heading: '3. Právny rámec autorstva a tretích strán',
        body: 'Autorské práva k vlastným dielam autora sa riadia Autorským zákonom SR č. 185/2015 Z. z. (najmä § 5 a § 13) a právom EÚ. Externé knižnice, AI modely, cloudové služby a príspevky tretích strán ostávajú vo vlastníctve ich pôvodných autorov a riadia sa ich vlastnými licenciami. Tento dokument je súkromným vyhlásením vlastníka a nenahrádza úradnú registráciu ochrannej známky ani notárske osvedčenie.'
      },
      {
        heading: '4. Oddelenie práv zákazníkov a používateľov',
        body: 'Používatelia a klienti Trinity spravujú výlučne svoj vlastný pracovný priestor, svoje účty a svoje dáta. Prístupom k platforme nezískavajú žiadne vlastnícke ani správcovské práva k jadru TRINITY ani k údajom iných používateľov.'
      }
    ]
  },
  terms: {
    id: 'terms',
    code: 'TOS-2026.12',
    title: 'Obchodné a prevádzkové podmienky (Terms of Service)',
    effective_date: '2026-12-15',
    summary: 'Záväzné pravidlá používania platformy TRINITY (auru.space), prevádzkovanej vlastníkom Ivan Sabo (Basterix / Basterix31, SR/EÚ).',
    sections: [
      {
        heading: '1. Prevádzkovateľ, rozsah služby a oprávnený prístup',
        body: 'Prevádzkovateľom a vlastníkom platformy TRINITY AI Studio (produkčná doména auru.space; vyhradený staging auru.dev) je Ivan Sabo (alias Basterix / Basterix31 · Underground Street Colective, Slovenská republika, EÚ; kontakt: usc31@auru.space). Platforma poskytuje orchestráciu AI modelov, generovanie webových aplikácií, správu domén a automatizované pracovné postupy striktne v rozsahu pridelenej licenčnej úrovne a platného účtu alebo API kľúča.'
      },
      {
        heading: '2. Pravdepodobnostná povaha AI výstupov a Truth Policy',
        body: 'Výstupy generované jazykovými a multimediálnymi modelmi sú pravdepodobnostné. Pred použitím výstupov v právnych, finančných, medicínskych alebo produkčných systémoch je používateľ povinný ich nezávisle overiť. TRINITY presadzuje Truth Policy 2.1 (žiadne vymyslené potvrdenia akcií bez dôkazu).'
      },
      {
        heading: '3. Pozastavenie prístupu a ochrana infraštruktúry',
        body: 'Vlastník a prevádzkovateľ si vyhradzuje právo okamžite obmedziť, pozastaviť alebo zablokovať prístup (HTTP 429 / 403) pri zistení spamu, obchádzania kvót, zneužitia API alebo porušenia Zásad prijateľného používania (AUP).'
      },
      {
        heading: '4. Rozhodné právo a obmedzenie zodpovednosti',
        body: 'Právne vzťahy sa riadia právnym poriadkom Slovenskej republiky a príslušnými predpismi Európskej únie (vrátane smernice EÚ 2019/770 pre digitálny obsah, ak sa uplatňuje). Služba sa poskytuje v stave „tak ako je“; prevádzkovateľ nezodpovedá za výpadky externých AI poskytovateľov ani škody spôsobené neoprávnenou automatizáciou.'
      }
    ]
  },
  aup: {
    id: 'aup',
    code: 'AUP-2026.12',
    title: 'Zásady prijateľného používania (Acceptable Use Policy & Anti-Spam)',
    effective_date: '2026-12-15',
    summary: 'Prísny zákaz spamu, zahlcovania tokenmi, extrakcie modelov a bezpečnostného zneužívania platformy TRINITY.',
    sections: [
      {
        heading: '1. Nulová tolerancia spamu a floodingu (Anti-Spam)',
        body: 'Automatizované zahlcovanie požiadavkami, opakované odosielanie identických promptov, token bombing a zneužívanie verejných formulárov na rozosielanie nevyžiadaných odkazov alebo phishingu je prísne zakázané.'
      },
      {
        heading: '2. Zákaz extrakcie a neoprávneného scrapingu',
        body: 'Používatelia nesmú používať výstupy TRINITY na hromadný scraping, trénovanie konkurenčných modelov, spätné inžinierstvo interných systémových inštrukcií ani obchádzanie kryptografických brán.'
      },
      {
        heading: '3. Zakázaný obsah a bezpečnostné útoky',
        body: 'Generovanie malvéru, exploitov, DDoS nástrojov, podvodného obsahu, neoprávnený prístup k cudzím účtom ani obchádzanie bezpečnostných kontrol (jailbreaking) nie je povolené.'
      },
      {
        heading: '4. Aktívne technické vynucovanie',
        body: 'Všetky vstupy prechádzajú kontrolou rate-limitov (RPM a denné kvóty), detekciou duplicitných payloadov, kontrolou veľkosti tela požiadavky a auditným záznamom incidentov v ops_abuse_incidents.'
      }
    ]
  },
  privacy: {
    id: 'privacy',
    code: 'PRIVACY-GDPR-2026.12',
    title: 'Ochrana osobných údajov a GDPR (Privacy Policy & GDPR Notice)',
    effective_date: '2026-12-15',
    summary: 'Informácie o spracúvaní osobných údajov podľa Nariadenia (EÚ) 2016/679 (GDPR) a zákona SR č. 18/2018 Z. z. — prevádzkovateľ Ivan Sabo (Basterix / Basterix31).',
    sections: [
      {
        heading: '1. Prevádzkovateľ osobných údajov (Data Controller)',
        body: 'Prevádzkovateľom projektu TRINITY (auru.space) je fyzická osoba — zakladateľ a vlastník Ivan Sabo (alias Basterix / Basterix31 · Underground Street Colective, Slovenská republika, EÚ). Kontakt pre GDPR a žiadosti dotknutých osôb: usc31@auru.space. Pri spustení verejnej komerčnej prevádzky prostredníctvom obchodnej spoločnosti alebo živnosti budú v tomto oznámení doplnené príslušné registračné údaje (IČO, sídlo).'
      },
      {
        heading: '2. Kategórie údajov, účely a právne základy (čl. 6 GDPR)',
        body: 'Podľa používaných funkcií sa môžu spracúvať: prihlasovacie a identifikačné údaje (e-mail, session tokeny), obsah konverzácií a projektov, technické a bezpečnostné logy (IP hash, auditný denník, anti-spam záznamy) a platobné/licenčné záznamy. Právnym základom je plnenie zmluvy/poskytovanie služby (čl. 6 ods. 1 písm. b)), oprávnený záujem na bezpečnosti a prevencii zneužitia (písm. f)), splnenie zákonnej povinnosti (písm. c)) alebo výslovný súhlas dotknutej osoby (písm. a)), ak je vyžadovaný.'
      },
      {
        heading: '3. Príjemcovia, sprostredkovatelia a cezhraničné prenosy',
        body: 'Infraštruktúra beží na sieti Cloudflare (Workers, D1, KV, R2, Workers AI). Pri aktívnom použití voliteľných AI alebo externých integrácií (napr. Google Gemini, OpenAI, GitHub, Firebase, Zapier) sa údaje prenášajú zvolenému poskytovateľovi podľa jeho podmienok a štandardných zmluvných doložiek (SCC) alebo príslušných záruk EÚ. Tajomstvá a API kľúče sa ukladajú výlučne v Cloudflare Secrets / Secrets Store alebo v šifrovanom trezore (AES-GCM), nikdy v Gite ani verejných logoch.'
      },
      {
        heading: '4. Práva dotknutých osôb a dozorný orgán (ÚOOÚ SR)',
        body: 'Podľa čl. 15 – 22 GDPR a zákona č. 18/2018 Z. z. máte právo na prístup k údajom, opravu, vymazanie („právo na zabudnutie“), obmedzenie spracúvania, prenosnosť údajov, namietať proti spracúvaniu, odvolať súhlas a podať návrh na začatie konania dozornému orgánu: Úrad na ochranu osobných údajov Slovenskej republiky (Hraničná 12, 820 07 Bratislava 27, https://dataprotection.gov.sk). Žiadosti adresujte na usc31@auru.space.'
      },
      {
        heading: '5. Stav právneho overenia (Truth Policy 2.1)',
        body: 'Toto oznámenie transparentne opisuje reálny stav prevádzky projektu. Samotné zverejnenie tejto stránky nepredstavuje externú certifikáciu súladu s GDPR; pred hromadnou verejnou komerčnou prevádzkou odporúčame finálne preskúmanie registra spracovateľských činností, retenčných lehôt a spracovateľských zmlúv (DPA) kvalifikovaným právnikom.'
      }
    ]
  },
  license: {
    id: 'license',
    code: 'TRINITY-COMMERCIAL-2.0',
    title: 'Licenčný rámec platformy a výstupov (MIT Open-Core & TRINITY-COMMERCIAL-2.0)',
    effective_date: '2026-12-15',
    summary: 'Duálny licenčný model vlastníka Ivan Sabo (Basterix / Basterix31): MIT Open-Core pre verejný repozitár a TRINITY-COMMERCIAL-2.0 pre komerčnú prevádzku a API licencie.',
    sections: [
      {
        heading: '1. Nositeľ autorských práv a poskytovateľ licencie (Licensor)',
        body: 'Výlučným nositeľom autorských práv a poskytovateľom licencií pre ekosystém TRINITY je Ivan Sabo (alias Basterix / Basterix31 · Underground Street Colective / US Colective, Slovenská republika, EÚ). Všetky vydané licenčné kľúče (trn_lic_*) a API prístupy sú viazané na túto licenčnú politiku.'
      },
      {
        heading: '2. Vlastníctvo výstupov používateľa',
        body: 'Pri platnej licencii Pro AI Studio, Enterprise Sovereign alebo Owner Root patria vygenerované webové projekty, HTML/CSS šablóny, dokumenty a kód vytvorené pre úlohy používateľa oprávnenému používateľovi alebo klientovi (v rozsahu práv umožnených príslušným právnym poriadkom).'
      },
      {
        heading: '3. Duálna licencia jadra (MIT Open-Core / TRINITY-COMMERCIAL-2.0)',
        body: 'Verejné zdrojové súbory v repozitári podliehajú licencii MIT (Copyright (c) 2026 Ivan Sabo (Basterix / Basterix31) & Underground Street Colective). Komerčná prevádzka hostovanej platformy, licenčné kvóty (Free Sandbox, Pro AI Studio, Enterprise Sovereign, Owner Root), bezpečnostný štít a značka TRINITY sa riadia licenciou TRINITY-COMMERCIAL-2.0. Odstraňovanie hlavičiek autorstva, licencie alebo Truth Policy je zakázané.'
      },
      {
        heading: '4. Vynucovanie licenčných kvót',
        body: 'Každý API kľúč (trn_live_*) a licenčný grant (trn_lic_*) nesie presnú definíciu max_rpm, dennej kvóty požiadaviek a povolených oprávnení (scopes).'
      }
    ]
  },
  ai_act: {
    id: 'ai_act',
    code: 'EU-AI-ACT-NOTICE-2026.12',
    title: 'Transparentnosť AI a súlad s EU AI Act (Nariadenie EÚ 2024/1689)',
    effective_date: '2026-12-15',
    summary: 'Povinné označenie interakcie s AI (čl. 50 EU AI Act), ľudský dohľad vlastníka Ivana Saba a auditovateľné záznamy.',
    sections: [
      {
        heading: '1. Jasná identifikácia systému umelej inteligencie (čl. 50 EU AI Act)',
        body: 'Používatelia sú výslovne informovaní, že komunikujú s automatizovaným systémom umelej inteligencie TRINITY, ktorý prevádzkuje Ivan Sabo (Basterix / Basterix31). Odpovede môžu kombinovať viacero modelových backendov podľa smerovacej politiky.'
      },
      {
        heading: '2. Ľudský dohľad (Human-in-the-Loop) a Truth Policy',
        body: 'Citlivé systémové akcie, finančné prevody, zmeny DNS a prideľovanie prístupov vyžadujú výslovnú autorizáciu vlastníka/administrátora, schvaľovací tiket a kryptografický záznam v auditnom denníku D1. Systém je navrhnutý tak, aby odmietal simulovať nevykonané operácie.'
      }
    ]
  },
  architecture: {
    id: 'architecture',
    code: 'TRINITY-ARCHITECTURE-2026.12',
    title: 'Architektúra TRINITY a prevádzkové hranice',
    effective_date: 'Technický prehľad · aktualizované 2026-12-15',
    summary: 'Prehľad produkčného Cloudflare Worker meshu, úložísk, bezpečnostných hraníc a overiteľnej prevádzky pod správou vlastníka Ivana Saba.',
    sections: [
      { heading: 'Produkčný runtime a domény', body: 'Hlavný vstupný runtime je zjednotený produkčný Cloudflare Worker trinity na doméne auru.space (s vyhradenou staging/holding doménou auru.dev). Produkčné, staging a lokálne prostredie sú prísne oddelené. Deklarovaná väzba sama osebe nie je dôkazom behu cieľovej služby bez živého overenia.' },
      { heading: 'Aplikačné vrstvy a mesh', body: 'HTTP/API, MCP a UI obsluhuje hlavný Worker trinity prepojený cez interné Cloudflare Service Bindings na špecializované produkčné workery (AURA, Core, Standalone, Hustle, trinity-cron); D1, KV, R2 a Workflows zabezpečujú perzistentný stav a dlhodobé úlohy; Local-Desktop a Local-Gateway zabezpečujú nezávisle autorizovanú lokálnu prácu.' },
      { heading: 'Autorizácia a dôkazy (Truth Policy 2.1)', body: 'Každá požiadavka sa overuje na strane servera. Úspech sa hlási až po potvrdenom dôkaze z cieľového systému (exit code 0, HTTP odpoveď, ID nasadenia). Návrh ani dry-run nie sú dôkazom produkčného vykonania.' },
      { heading: 'Dáta, tajomstvá a právne dokumenty', body: 'Tajomstvá patria výlučne do Cloudflare Secrets / Secrets Store (await env.BINDING.get()) alebo šifrovaného trezoru — nikdy do Gitu, logov ani dokumentácie. Kompletné právne dokumenty sú zosynchronizované v docs/legal/ a na verejných trasách /ownership, /terms, /privacy, /license, /aup a /security-policy.' }
    ]
  }
});

// In-memory fallback structures for stateless/unit-test environments without full D1 tables.
const memWindowBuckets = new Map();
const memDuplicateFingerprints = new Map();
const memAbuseBans = new Map();

const SPAM_KEYWORD_PATTERNS = [
  /(?:viagra|cialis|casino\s+bonus|free\s+crypto\s+airdrop|claim\s+your\s+usdt|seed\s+phrase\s+recovery|wire\s+transfer\s+urgent)/i,
  /(?:<script\b|javascript:|onerror\s*=|union\s+all\s+select|drop\s+table\s+ops_)/i
];

export function clientIpFromRequest(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local-loopback'
  );
}

/**
 * Fast deterministic prompt check against spam, token bombing, and automated abuse.
 */
export function inspectPromptAbuse(rawText, { maxChars = 16000, maxUrls = 10 } = {}) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text.trim()) return { ok: true, flags: [] };
  const flags = [];
  if (text.length > maxChars) {
    return { ok: false, severity: 'high', reason: `Text exceeds the allowed security limit (${maxChars} characters).`, flags: ['payload_too_large'] };
  }
  // Single character repeated 180+ times consecutively
  if (/(.)\1{179,}/s.test(text)) {
    return { ok: false, severity: 'medium', reason: 'Detected noise string of repeated characters.', flags: ['char_flood'] };
  }
  // Repeated identical block >= 14 chars at least 10 times consecutively (token bombing / padding flood)
  if (/(.{14,64})\1{9,}/s.test(text)) {
    return { ok: false, severity: 'high', reason: 'Detected repetitive spam pattern (token flooding).', flags: ['repetition_flood'] };
  }
  const urlMatches = text.match(/https?:\/\/[^\s]+/gi) || [];
  if (urlMatches.length > maxUrls) {
    return { ok: false, severity: 'high', reason: `Too many external links in a single message (${urlMatches.length} > ${maxUrls}).`, flags: ['url_spam'] };
  }
  for (const rx of SPAM_KEYWORD_PATTERNS) {
    if (rx.test(text)) {
      return { ok: false, severity: 'high', reason: 'Content blocked by security filter (AUP / Anti-Spam).', flags: ['aup_blocked_pattern'] };
    }
  }
  return { ok: true, flags };
}

/**
 * Inspects public escrow / contact form submissions against bots and link spam.
 */
export function inspectEscrowInquirySpam(body = {}) {
  // Honeypot trap for automated bots
  if (body.website || body.company_url || body._hp || body.hp_field) {
    return { ok: false, severity: 'high', reason: 'Request failed anti-bot check (honeypot).' };
  }
  const notes = String(body.buyer_notes || '');
  const urls = notes.match(/https?:\/\/[^\s]+/gi) || [];
  if (urls.length > 2) {
    return { ok: false, severity: 'medium', reason: 'Notes contain an excessive number of external links.' };
  }
  const promptCheck = inspectPromptAbuse(`${body.domain_name || ''} ${notes}`, { maxChars: 2000, maxUrls: 2 });
  if (!promptCheck.ok) return promptCheck;
  return { ok: true };
}

async function consumeSlidingQuota(env, bucketKey, maxRpm, windowSeconds = 60) {
  const windowId = Math.floor(Date.now() / (windowSeconds * 1000));
  if (env?.DB?.prepare) {
    try {
      const row = await env.DB.prepare(
        `INSERT INTO ops_limits(key, window, count) VALUES (?, ?, 1)
         ON CONFLICT(key) DO UPDATE SET window=excluded.window,
         count=CASE WHEN ops_limits.window=excluded.window THEN ops_limits.count+1 ELSE 1 END
         RETURNING count`
      ).bind(bucketKey, windowId).first();
      if (row && Number.isFinite(Number(row.count))) {
        return Number(row.count);
      }
    } catch {
      // Fallback to in-memory counter in unit tests or environments without migrations
    }
  }
  const memKey = `${bucketKey}:${windowId}`;
  const nextCount = (memWindowBuckets.get(memKey) || 0) + 1;
  memWindowBuckets.set(memKey, nextCount);
  if (memWindowBuckets.size > 5000) {
    const firstKey = memWindowBuckets.keys().next().value;
    if (firstKey) memWindowBuckets.delete(firstKey);
  }
  return nextCount;
}

async function incrementDailyUsage(env, actorKey, dailyLimit, blocked = false) {
  const day = new Date().toISOString().slice(0, 10);
  const usageKey = `${actorKey}:${day}`;
  if (!env?.DB?.prepare) {
    return { count: 1, limit: dailyLimit, enforced: false };
  }
  try {
    const row = await env.DB.prepare(
      `INSERT INTO ops_daily_usage(usage_key, request_count, blocked_count, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(usage_key) DO UPDATE SET
         request_count = ops_daily_usage.request_count + excluded.request_count,
         blocked_count = ops_daily_usage.blocked_count + excluded.blocked_count,
         updated_at = datetime('now')
       RETURNING request_count, blocked_count`
    ).bind(usageKey, blocked ? 0 : 1, blocked ? 1 : 0).first();
    return {
      count: Number(row?.request_count || 1),
      blocked_count: Number(row?.blocked_count || 0),
      limit: dailyLimit,
      enforced: true
    };
  } catch {
    return { count: 1, limit: dailyLimit, enforced: false };
  }
}

export async function recordAbuseIncident(env, { actorHash, route, reason, severity = 'medium', banSeconds = 0, sample = '' }) {
  const blockedUntil = banSeconds > 0 ? Date.now() + banSeconds * 1000 : null;
  if (blockedUntil) {
    memAbuseBans.set(actorHash, blockedUntil);
    if (env?.Mastermind?.put) {
      await env.Mastermind.put(`shield:ban:${actorHash}`, JSON.stringify({ blockedUntil, reason, route }), {
        expirationTtl: Math.max(60, Math.min(86400, banSeconds))
      }).catch(() => {});
    }
  }
  if (env?.DB?.prepare) {
    try {
      await env.DB.prepare(
        `INSERT INTO ops_abuse_incidents(id, actor_hash, route, reason, severity, blocked_until, sample_snippet)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        crypto.randomUUID(),
        actorHash,
        String(route || '/').slice(0, 160),
        String(reason || 'Abuse detected').slice(0, 400),
        severity,
        blockedUntil,
        String(sample || '').slice(0, 240)
      ).run();
    } catch {}
  }
}

async function isActorBanned(env, actorHash) {
  const memUntil = memAbuseBans.get(actorHash);
  if (memUntil && memUntil > Date.now()) {
    return Math.ceil((memUntil - Date.now()) / 1000);
  }
  memAbuseBans.delete(actorHash);
  if (env?.Mastermind?.get) {
    try {
      const raw = await env.Mastermind.get(`shield:ban:${actorHash}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.blockedUntil > Date.now()) {
          return Math.ceil((parsed.blockedUntil - Date.now()) / 1000);
        }
      }
    } catch {}
  }
  if (env?.DB?.prepare) {
    try {
      const row = await env.DB.prepare(
        'SELECT blocked_until FROM ops_abuse_incidents WHERE actor_hash=? AND blocked_until > ? ORDER BY blocked_until DESC LIMIT 1'
      ).bind(actorHash, Date.now()).first();
      if (row?.blocked_until && row.blocked_until > Date.now()) {
        return Math.ceil((row.blocked_until - Date.now()) / 1000);
      }
    } catch {}
  }
  return 0;
}

/**
 * Resolves the active license tier for a request (Owner/Admin, X-Trinity-License grant, or Free Sandbox).
 */
export async function resolveLicenseContext(request, env, user = null) {
  const headerLicense = request?.headers?.get('X-Trinity-License')?.trim();
  if (headerLicense && headerLicense.startsWith('trn_lic_') && env?.DB?.prepare) {
    try {
      const row = await env.DB.prepare(
        `SELECT * FROM ops_license_grants
         WHERE license_key_hash=? AND status='active' AND (expires_at IS NULL OR julianday(expires_at)>julianday('now'))`
      ).bind(await hash(headerLicense)).first();
      if (row) {
        const tierMeta = LICENSE_TIERS[row.tier] || LICENSE_TIERS.pro_studio;
        return {
          tier: row.tier,
          tier_name: tierMeta.name,
          badge: tierMeta.badge,
          license_id: row.id,
          license_prefix: row.license_prefix,
          license_type: row.license_type,
          max_rpm: row.max_rpm || tierMeta.max_rpm,
          daily_requests_limit: row.daily_requests_limit || tierMeta.daily_requests_limit,
          max_payload_bytes: row.max_payload_bytes || tierMeta.max_payload_bytes,
          commercial_rights: row.commercial_rights === 1,
          authenticated: true,
          subject: row.subject_id
        };
      }
    } catch {}
  }

  if (user && ['owner', 'admin'].includes(user.role)) {
    const tier = user.role === 'owner' ? LICENSE_TIERS.owner_root : LICENSE_TIERS.pro_studio;
    return {
      tier: tier.id,
      tier_name: tier.name,
      badge: tier.badge,
      license_id: `role:${user.role}`,
      license_prefix: user.role === 'owner' ? 'trn_root_sovereign' : 'trn_admin_pro',
      license_type: 'TRINITY-COMMERCIAL-2.0',
      max_rpm: tier.max_rpm,
      daily_requests_limit: tier.daily_requests_limit,
      max_payload_bytes: tier.max_payload_bytes,
      commercial_rights: tier.commercial_rights,
      authenticated: true,
      subject: user.email || user.id
    };
  }

  if (user && user.role && user.role !== 'guest') {
    const tier = LICENSE_TIERS.pro_studio;
    return {
      tier: tier.id,
      tier_name: tier.name,
      badge: tier.badge,
      license_id: `user:${user.id}`,
      license_prefix: 'trn_user_pro',
      license_type: 'TRINITY-COMMERCIAL-2.0',
      max_rpm: tier.max_rpm,
      daily_requests_limit: tier.daily_requests_limit,
      max_payload_bytes: tier.max_payload_bytes,
      commercial_rights: tier.commercial_rights,
      authenticated: true,
      subject: user.email || user.id
    };
  }

  const sandbox = LICENSE_TIERS.free_sandbox;
  return {
    tier: sandbox.id,
    tier_name: sandbox.name,
    badge: sandbox.badge,
    license_id: 'public-sandbox',
    license_prefix: 'trn_sandbox_public',
    license_type: 'TRINITY-SANDBOX-EVALUATION',
    max_rpm: sandbox.max_rpm,
    daily_requests_limit: sandbox.daily_requests_limit,
    max_payload_bytes: sandbox.max_payload_bytes,
    commercial_rights: false,
    authenticated: false,
    subject: 'guest'
  };
}

/**
 * Verifies a Cloudflare Turnstile token when TURNSTILE_SECRET_KEY is configured and the caller is not an authenticated user/admin/owner.
 */
export async function verifyTurnstileIfConfigured(request, env, body = {}, user = null) {
  if (!env?.TURNSTILE_SECRET_KEY) return { checked: false, ok: true };
  if (user && ['owner', 'admin', 'user'].includes(user.role)) return { checked: false, ok: true };
  const token = String(
    body?.turnstile_token ||
    body?.['cf-turnstile-response'] ||
    request.headers.get('CF-Turnstile-Response') ||
    ''
  ).trim();
  if (!token) {
    throw new HttpError(403, 'Anti-bot verification (Cloudflare Turnstile) is required.');
  }
  const form = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
    remoteip: clientIpFromRequest(request)
  });
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!data?.success) {
    throw new HttpError(403, 'Anti-bot verification (Turnstile) failed.');
  }
  return { checked: true, ok: true };
}

/**
 * Primary Anti-Spam and License Quota enforcement gate for chat, forms, and public AI endpoints.
 */
export async function enforceAntiSpamShield(request, env, {
  route = '/',
  user = null,
  promptText = '',
  maxRpmOverride = null,
  windowSeconds = 60,
  detectDuplicates = true
} = {}) {
  const ip = clientIpFromRequest(request);
  const actorIdentity = user?.email || user?.id || ip;
  const actorHash = (await hash(String(actorIdentity))).slice(0, 24);
  const license = await resolveLicenseContext(request, env, user);

  const retryBan = await isActorBanned(env, actorHash);
  if (retryBan > 0) {
    throw new HttpError(429, `Access temporarily suspended for anti-spam protection. Try again in ${retryBan}s.`);
  }

  const maxRpm = maxRpmOverride || license.max_rpm;
  const bucketKey = `shield:${route}:${actorHash}`;
  const currentCount = await consumeSlidingQuota(env, bucketKey, maxRpm, windowSeconds);
  const remaining = Math.max(0, maxRpm - currentCount);

  if (currentCount > maxRpm) {
    await incrementDailyUsage(env, actorHash, license.daily_requests_limit, true);
    if (currentCount > maxRpm + 5) {
      await recordAbuseIncident(env, {
        actorHash,
        route,
        reason: `Rate limit burst (${currentCount}/${maxRpm} per ${windowSeconds}s)`,
        severity: 'high',
        banSeconds: 180
      });
    }
    throw new HttpError(429, `Rate limit exceeded (${maxRpm}/${windowSeconds}s for tier ${license.tier_name}). Please try again shortly.`);
  }

  const daily = await incrementDailyUsage(env, actorHash, license.daily_requests_limit, false);
  if (daily.enforced && daily.count > license.daily_requests_limit) {
    throw new HttpError(429, `Daily license quota (${license.daily_requests_limit} requests) exhausted.`);
  }

  if (promptText) {
    const abuse = inspectPromptAbuse(promptText, {
      maxChars: Math.min(48000, Math.floor(license.max_payload_bytes / 2)),
      maxUrls: license.authenticated ? 20 : 6
    });
    if (!abuse.ok) {
      await recordAbuseIncident(env, {
        actorHash,
        route,
        reason: abuse.reason,
        severity: abuse.severity,
        banSeconds: license.authenticated ? 0 : 300,
        sample: promptText.slice(0, 200)
      });
      throw new HttpError(400, abuse.reason);
    }

    if (detectDuplicates && !license.authenticated && promptText.trim().length > 8) {
      const fp = (await hash(`${actorHash}:${route}:${promptText.trim().toLowerCase()}`)).slice(0, 24);
      const now = Date.now();
      const prev = memDuplicateFingerprints.get(fp);
      const recentHits = prev && (now - prev.ts < 60_000) ? prev.hits + 1 : 1;
      memDuplicateFingerprints.set(fp, { ts: now, hits: recentHits });
      if (memDuplicateFingerprints.size > 4000) {
        const first = memDuplicateFingerprints.keys().next().value;
        if (first) memDuplicateFingerprints.delete(first);
      }
      if (recentHits > 4) {
        await recordAbuseIncident(env, {
          actorHash,
          route,
          reason: 'Repeated identical prompt spam burst',
          severity: 'high',
          banSeconds: 240,
          sample: promptText.slice(0, 180)
        });
        throw new HttpError(429, 'Repeated identical request spam detected. Access has been temporarily restricted.');
      }
    }
  }

  return {
    ok: true,
    actorHash,
    license,
    rateLimitHeaders: {
      'X-RateLimit-Limit': String(maxRpm),
      'X-RateLimit-Remaining': String(remaining),
      'X-RateLimit-Policy': `${maxRpm};w=${windowSeconds};tier="${license.tier}"`,
      'X-Trinity-License-Tier': license.tier,
      'X-Trinity-Policy-Version': POLICY_VERSION
    }
  };
}

export function withRateLimitHeaders(response, shieldHeaders = {}) {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(shieldHeaders || {})) {
    out.headers.set(k, String(v));
  }
  out.headers.set('X-Content-Type-Options', 'nosniff');
  return out;
}

export const issueLicenseSchema = z.object({
  subject_id: z.string().trim().min(2).max(160),
  tier: z.enum(['free_sandbox', 'pro_studio', 'enterprise_sovereign', 'owner_root']).default('pro_studio'),
  expires_days: z.number().int().min(1).max(3650).nullable().optional().default(365)
}).strict();

export async function issueLicenseGrant(env, issuedBy, input) {
  if (!env?.DB?.prepare) throw new HttpError(503, 'D1 database is not connected.');
  const data = issueLicenseSchema.parse(input);
  const tierMeta = LICENSE_TIERS[data.tier];
  const material = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
  const key = `trn_lic_${material}`;
  const prefix = key.slice(0, 16);
  const id = crypto.randomUUID();
  const expiresAt = data.expires_days ? new Date(Date.now() + data.expires_days * 86_400_000).toISOString() : null;
  const row = await env.DB.prepare(
    `INSERT INTO ops_license_grants
      (id, subject_id, license_key_hash, license_prefix, tier, license_type, max_rpm, daily_requests_limit, max_payload_bytes, commercial_rights, status, issued_by, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
     RETURNING id, subject_id, license_prefix, tier, license_type, max_rpm, daily_requests_limit, max_payload_bytes, commercial_rights, status, issued_by, expires_at, created_at`
  ).bind(
    id,
    data.subject_id,
    await hash(key),
    prefix,
    tierMeta.id,
    'TRINITY-COMMERCIAL-2.0',
    tierMeta.max_rpm,
    tierMeta.daily_requests_limit,
    tierMeta.max_payload_bytes,
    tierMeta.commercial_rights ? 1 : 0,
    issuedBy || 'owner',
    expiresAt
  ).first();
  return { ...row, commercial_rights: row.commercial_rights === 1, license_key: key, visible_once: true };
}

export async function listLicenseGrants(env) {
  if (!env?.DB?.prepare) return [];
  try {
    const res = await env.DB.prepare(
      `SELECT id, subject_id, license_prefix, tier, license_type, max_rpm, daily_requests_limit, commercial_rights, status, issued_by, expires_at, created_at
       FROM ops_license_grants ORDER BY created_at DESC LIMIT 50`
    ).all();
    return (res.results || []).map((r) => ({ ...r, commercial_rights: r.commercial_rights === 1 }));
  } catch {
    return [];
  }
}

export async function revokeLicenseGrant(env, id) {
  if (!env?.DB?.prepare) throw new HttpError(503, 'D1 database is not connected.');
  const row = await env.DB.prepare(
    `UPDATE ops_license_grants SET status='revoked', updated_at=datetime('now') WHERE id=? AND status='active' RETURNING id, subject_id, license_prefix, status`
  ).bind(id).first();
  if (!row) throw new HttpError(404, 'No active license grant found with this ID.');
  return row;
}

export async function recordPolicyAcceptance(request, env, actorId, docs = ['terms', 'aup', 'privacy', 'license', 'ai_act']) {
  const validDocs = Array.isArray(docs) ? docs.filter((d) => Boolean(TRINITY_POLICIES[d])) : ['terms', 'aup', 'privacy', 'license'];
  const id = crypto.randomUUID();
  const ipHash = (await hash(clientIpFromRequest(request))).slice(0, 24);
  const userAgent = String(request.headers.get('User-Agent') || '').slice(0, 180);
  if (env?.DB?.prepare) {
    try {
      await env.DB.prepare(
        `INSERT INTO ops_policy_acceptances(id, actor_id, policy_version, document_codes_json, ip_hash, user_agent)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(id, actorId, POLICY_VERSION, JSON.stringify(validDocs), ipHash, userAgent).run();
    } catch {}
  }
  return {
    ok: true,
    acceptance_id: id,
    actor_id: actorId,
    policy_version: POLICY_VERSION,
    documents: validDocs,
    accepted_at: new Date().toISOString()
  };
}

export async function getShieldStatus(env) {
  const summary = {
    shield_active: true,
    policy_version: POLICY_VERSION,
    turnstile_configured: Boolean(env?.TURNSTILE_SECRET_KEY),
    strict_mode: env?.STRICT_MODE !== 'false',
    license_tiers: Object.values(LICENSE_TIERS),
    legal_charter_count: SOVEREIGN_LEGAL_CHARTER_20.length,
    incidents_recent: [],
    active_bans: 0,
    active_licenses_count: 0,
    policy_acceptances_count: 0
  };
  if (!env?.DB?.prepare) return summary;
  try {
    const [incidents, bans, licenses, acceptances] = await Promise.all([
      env.DB.prepare('SELECT id, actor_hash, route, reason, severity, blocked_until, created_at FROM ops_abuse_incidents ORDER BY created_at DESC LIMIT 20').all(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM ops_abuse_incidents WHERE blocked_until > ?').bind(Date.now()).first(),
      env.DB.prepare("SELECT COUNT(*) AS cnt FROM ops_license_grants WHERE status='active'").first(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM ops_policy_acceptances WHERE policy_version=?').bind(POLICY_VERSION).first()
    ]);
    summary.incidents_recent = incidents?.results || [];
    summary.active_bans = Number(bans?.cnt || 0);
    summary.active_licenses_count = Number(licenses?.cnt || 0);
    summary.policy_acceptances_count = Number(acceptances?.cnt || 0);
  } catch {}
  return summary;
}

function esc(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders public legal, licensing, and architecture overview HTML pages.
 */
export function renderLegalHtml({ docId = 'legal', host = 'auru.space', version = '13.0.0' } = {}) {
  const safeHost = esc(host);
  const doc = TRINITY_POLICIES[docId] || null;
  const navItems = [
    { href: '/legal', id: 'legal', label: 'Prehľad & Licencie' },
    { href: '/ownership', id: 'ownership', label: 'List vlastníctva' },
    { href: '/terms', id: 'terms', label: 'Podmienky (ToS)' },
    { href: '/aup', id: 'aup', label: 'Anti-Spam & AUP' },
    { href: '/privacy', id: 'privacy', label: 'Súkromie (GDPR)' },
    { href: '/license', id: 'license', label: 'Licencie' },
    { href: '/security-policy', id: 'ai_act', label: 'EU AI Act & Bezpečnosť' },
    { href: '/architecture', id: 'architecture', label: 'Architektúra' }
  ];

  const ownerBanner = `<div class="owner-banner">
    <strong>Vlastník a zakladateľ projektu (Sovereign Owner):</strong> ${esc(PLATFORM_OWNER.full_name)} (${esc(PLATFORM_OWNER.aliases.join(' / '))}) · ${esc(PLATFORM_OWNER.collective)} · ${esc(PLATFORM_OWNER.jurisdiction)} · Kontakt: <a href="mailto:${esc(CONTACT_SECURITY_EMAIL)}">${esc(CONTACT_SECURITY_EMAIL)}</a>
  </div>`;

  const mainContent = doc
    ? `<article class="doc-card">
        ${ownerBanner}
        <aside class="review-notice"><strong>Právne upozornenie (Truth Policy 2.1):</strong> dokumenty sú zosúladené so skutočným stavom produkcie TRINITY (${safeHost}). Zverejnenie tejto stránky nenahrádza individuálne právne poradenstvo ani úradnú certifikáciu; pri prípadnom prechode na obchodnú spoločnosť doplňte príslušné IČO a sídlo.</aside>
        <div class="doc-meta">
          <span class="pill">${esc(doc.code)}</span>
          <span>Účinnosť ${esc(doc.effective_date)}</span>
          <span>Verzia politík ${esc(POLICY_VERSION)}</span>
        </div>
        <h1>${esc(doc.title)}</h1>
        <p class="lead">${esc(doc.summary)}</p>
        <div class="sections">
          ${doc.sections.map((s) => `<section><h2>${esc(s.heading)}</h2><p>${esc(s.body)}</p></section>`).join('')}
        </div>
      </article>`
    : `<article class="doc-card">
        ${ownerBanner}
        <aside class="review-notice"><strong>Právne upozornenie (Truth Policy 2.1):</strong> tento portál sumarizuje oficiálne vyhlásenie vlastníka, podmienky, GDPR, licencie a EU AI Act pre produkčnú platformu TRINITY (${safeHost}).</aside>
        <div class="doc-meta">
          <span class="pill">GOVERNANCE · ${esc(POLICY_VERSION)}</span>
          <span>${esc(PLATFORM_LEGAL_ENTITY)}</span>
        </div>
        <h1>Právny rámec, List vlastníctva, GDPR &amp; Licencie</h1>
        <p class="lead">Kompletná zosynchronizovaná právna a licenčná dokumentácia platformy TRINITY na <code>${safeHost}</code> — výlučný vlastník <strong>${esc(PLATFORM_OWNER.full_name)} (${esc(PLATFORM_OWNER.aliases.join(' / '))})</strong>.</p>
        <div class="grid">
          ${Object.values(TRINITY_POLICIES).map((p) => {
            const path = p.id === 'ai_act' ? '/security-policy' : `/${p.id}`;
            return `<a class="card" href="${path}">
              <span class="code">${esc(p.code)}</span>
              <h2>${esc(p.title)}</h2>
              <p>${esc(p.summary)}</p>
            </a>`;
          }).join('')}
        </div>
        <h2 class="subhead">License Tiers &amp; Anti-Spam Quotas</h2>
        <div class="tiers">
          ${Object.values(LICENSE_TIERS).map((tier) => `<div class="tier">
            <span class="pill">${esc(tier.badge)}</span>
            <h3>${esc(tier.name)}</h3>
            <p>${esc(tier.description)}</p>
            <ul>
              <li>Rate limit: <strong>${tier.max_rpm} req/min</strong></li>
              <li>Daily limit: <strong>${tier.daily_requests_limit.toLocaleString('en-US')} req/day</strong></li>
              <li>Max payload: <strong>${Math.round(tier.max_payload_bytes / 1024)} KB</strong></li>
              <li>Commercial rights: <strong>${tier.commercial_rights ? 'Yes' : 'Evaluation only'}</strong></li>
            </ul>
          </div>`).join('')}
        </div>
      </article>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Trinity · Licenses &amp; Policies (${esc(version)})</title>
  <style>
    :root { --bg:#09090b; --surface:#111114; --card:#16161a; --line:rgba(255,255,255,0.09); --ink:#fafafa; --muted:#a1a1aa; --accent:#6366f1; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--bg); color:var(--ink); font-family:Inter,"Segoe UI",system-ui,sans-serif; line-height:1.65; padding:24px 18px 64px; -webkit-font-smoothing:antialiased; }
    .wrap { max-width:980px; margin:0 auto; }
    .topbar { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:12px 16px; border:1px solid var(--line); border-radius:12px; background:var(--surface); margin-bottom:20px; }
    .brand { display:flex; align-items:center; gap:10px; color:var(--ink); text-decoration:none; font-weight:600; font-size:14px; }
    .mark { width:28px; height:28px; border-radius:8px; background:var(--accent); display:grid; place-items:center; font-weight:700; color:#fff; }
    .nav { display:flex; flex-wrap:wrap; gap:6px; }
    .nav a { text-decoration:none; color:var(--muted); font-size:12.5px; padding:6px 10px; border-radius:8px; border:1px solid transparent; transition:.15s ease; }
    .nav a:hover, .nav a.active { color:var(--ink); background:rgba(255,255,255,0.06); border-color:var(--line); }
    .doc-card { background:var(--surface); border:1px solid var(--line); border-radius:16px; padding:32px; }
    .owner-banner { margin-bottom:14px; padding:12px 16px; border:1px solid rgba(16,185,129,.35); border-radius:10px; background:rgba(16,185,129,.08); color:#a7f3d0; font-size:13px; }
    .owner-banner a { color:#6ee7b7; text-decoration:underline; }
    .review-notice { margin-bottom:22px; padding:14px 16px; border:1px solid rgba(251,191,36,.35); border-radius:10px; background:rgba(251,191,36,.08); color:#fde68a; font-size:13px; }
    .doc-meta { display:flex; flex-wrap:wrap; gap:12px; align-items:center; font-size:12px; color:var(--muted); margin-bottom:14px; }
    .pill { display:inline-block; padding:3px 9px; border-radius:999px; font:600 11px/1.2 ui-monospace,Consolas,monospace; background:rgba(99,102,241,0.16); color:#a5b4fc; border:1px solid rgba(99,102,241,0.3); }
    h1 { font-size:clamp(24px,3.2vw,32px); letter-spacing:-0.025em; margin-bottom:10px; }
    .lead { color:var(--muted); font-size:15px; margin-bottom:26px; }
    .sections { display:grid; gap:18px; }
    .sections section { padding:18px 20px; border-radius:12px; background:var(--card); border:1px solid var(--line); }
    .sections h2 { font-size:15px; margin-bottom:6px; color:#f4f4f5; }
    .sections p { font-size:13.8px; color:var(--muted); }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:12px; margin-bottom:28px; }
    .card { display:block; text-decoration:none; background:var(--card); border:1px solid var(--line); border-radius:12px; padding:18px; transition:.15s ease; }
    .card:hover { border-color:rgba(99,102,241,0.5); transform:translateY(-1px); }
    .card .code { font:600 11px ui-monospace,Consolas,monospace; color:#a5b4fc; }
    .card h2 { font-size:15px; color:var(--ink); margin:6px 0; }
    .card p { font-size:13px; color:var(--muted); }
    .subhead { font-size:18px; margin-bottom:14px; }
    .tiers { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:12px; }
    .tier { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:18px; }
    .tier h3 { font-size:15px; margin:10px 0 6px; }
    .tier p { font-size:12.5px; color:var(--muted); margin-bottom:12px; }
    .tier ul { list-style:none; font-size:12.5px; color:#d4d4d8; display:grid; gap:5px; }
    footer { margin-top:24px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; font-size:12px; color:var(--muted); }
    footer a { color:#a5b4fc; text-decoration:none; }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <a href="/" class="brand"><span class="mark">T</span><span>Trinity AI Studio</span></a>
      <nav class="nav">
        ${navItems.map((n) => `<a href="${n.href}" class="${n.id === docId ? 'active' : ''}">${n.label}</a>`).join('')}
      </nav>
    </header>
    ${mainContent}
    <footer>
      <span>&copy; 2026 ${esc(PLATFORM_LEGAL_ENTITY)} · Anti-Spam &amp; Rate Limiting Active</span>
      <span><a href="/ownership">List vlastníctva</a> · <a href="/">Back to Workspace</a> · <a href="/landing">Platform Overview</a></span>
    </footer>
  </div>
</body>
</html>`;
}
