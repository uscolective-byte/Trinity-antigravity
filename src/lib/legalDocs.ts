export type LegalDocSlug = 'ownership' | 'terms' | 'privacy' | 'license' | 'ai-disclosure';

export interface LegalDocMeta {
  slug: LegalDocSlug;
  title: string;
  shortLabel: string;
  code: string;
  lastUpdated: string;
}

export const TRINITY_OWNER_INFO = {
  fullName: 'Ivan Sabo',
  aliases: 'Basterix / Basterix31',
  collective: 'Underground Street Colective (US Colective)',
  role: 'Founder, Sovereign Owner & Chief Architect',
  jurisdiction: 'Slovenská republika (Európska únia)',
  primaryDomain: 'auru.space',
  stagingDomain: 'auru.dev',
  repository: 'https://github.com/uscolective-byte/Trinity-antigravity',
  contactEmails: ['usc31@auru.space']
} as const;

export const LEGAL_DOCS: Record<LegalDocSlug, LegalDocMeta> = {
  ownership: {
    slug: 'ownership',
    title: 'List vlastníctva, autorstva a duševného vlastníctva (Ownership & IP)',
    shortLabel: 'List vlastníctva',
    code: 'OWNERSHIP-IP-2026.12',
    lastUpdated: '2026-12-15'
  },
  terms: {
    slug: 'terms',
    title: 'Obchodné a prevádzkové podmienky (Terms of Service & AUP)',
    shortLabel: 'Podmienky (ToS)',
    code: 'TOS-2026.12',
    lastUpdated: '2026-12-15'
  },
  privacy: {
    slug: 'privacy',
    title: 'Ochrana osobných údajov a GDPR (Privacy Policy)',
    shortLabel: 'GDPR & Súkromie',
    code: 'PRIVACY-GDPR-2026.12',
    lastUpdated: '2026-12-15'
  },
  license: {
    slug: 'license',
    title: 'Licenčný rámec (MIT Open-Core & TRINITY-COMMERCIAL-2.0)',
    shortLabel: 'Licencie',
    code: 'TRINITY-COMMERCIAL-2.0',
    lastUpdated: '2026-12-15'
  },
  'ai-disclosure': {
    slug: 'ai-disclosure',
    title: 'Transparentnosť AI — EU AI Act (Nariadenie EÚ 2024/1689)',
    shortLabel: 'EU AI Act',
    code: 'EU-AI-ACT-NOTICE-2026.12',
    lastUpdated: '2026-12-15'
  }
};

const EDGE_LEGAL_CONTENT: Record<LegalDocSlug, string> = {
  ownership:
    'Zakladateľ, výlučný vlastník a hlavný architekt projektu TRINITY (auru.space / auru.dev, repozitár uscolective-byte/Trinity-antigravity) je Ivan Sabo (alias Basterix / Basterix31 · Underground Street Colective, Slovenská republika, EÚ). Kontakt: usc31@auru.space. Vlastné autorské práva sa riadia Autorským zákonom SR č. 185/2015 Z. z.; externé knižnice a služby tretích strán sa riadia svojimi pôvodnými licenciami.',
  terms:
    'Prevádzkovateľom platformy TRINITY (auru.space / auru.dev) je vlastník Ivan Sabo (Basterix / Basterix31, Slovenská republika, EÚ; kontakt: usc31@auru.space). Používaním služby súhlasíte s právnym poriadkom SR a EÚ, zákazom spamu a zneužitia (AUP) a povinnosťou nezávisle overiť AI výstupy pred produkčným použitím.',
  privacy:
    'Prevádzkovateľom osobných údajov podľa Nariadenia (EÚ) 2016/679 (GDPR) a zákona SR č. 18/2018 Z. z. je fyzická osoba — vlastník projektu Ivan Sabo (Basterix / Basterix31, Slovenská republika, EÚ; kontakt: usc31@auru.space). Infraštruktúra beží na Cloudflare (Workers, D1, KV, R2, Secrets Store). Dotknuté osoby majú právo na prístup, opravu, výmaz, obmedzenie, prenosnosť, námietku a sťažnosť na ÚOOÚ SR (dataprotection.gov.sk).',
  license:
    'Duálna licencia vlastníka Ivan Sabo (Basterix / Basterix31 · Underground Street Colective): verejný repozitár podlieha MIT licencii (Copyright (c) 2026 Ivan Sabo), hostovaná platforma, licenčné úrovne (Free Sandbox, Pro AI Studio, Enterprise Sovereign, Owner Root) a značka TRINITY podliehajú TRINITY-COMMERCIAL-2.0.',
  'ai-disclosure':
    'Oznámenie podľa čl. 50 EU AI Act (Nariadenie EÚ 2024/1689): TRINITY je systém umelej inteligencie prevádzkovaný pod ľudským dohľadom výlučného vlastníka Ivana Saba (Basterix / Basterix31) v prísnom režime Truth Policy 2.1 bez simulovania nevykonaných operácií.'
};

export function readLegalDocument(slug: LegalDocSlug) {
  const meta = LEGAL_DOCS[slug];
  const content = EDGE_LEGAL_CONTENT[slug];
  return {
    meta,
    owner: TRINITY_OWNER_INFO,
    content,
    hasPendingPlaceholders: content.includes('[DOPLNIŤ')
  };
}
