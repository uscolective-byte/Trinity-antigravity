export type LegalDocSlug = "ownership" | "terms" | "privacy" | "ai-disclosure";

export interface LegalDocMeta {
  slug: LegalDocSlug;
  title: string;
  shortLabel: string;
  lastUpdated: string;
}

export const LEGAL_DOCS: Record<LegalDocSlug, LegalDocMeta> = {
  ownership: { slug: "ownership", title: "Ownership & IP Declaration", shortLabel: "Ownership & IP", lastUpdated: "2026-12-07" },
  terms: { slug: "terms", title: "Terms of Service", shortLabel: "Terms of Service", lastUpdated: "2026-12-07" },
  privacy: { slug: "privacy", title: "Privacy Policy & GDPR", shortLabel: "GDPR & Privacy", lastUpdated: "2026-12-07" },
  "ai-disclosure": { slug: "ai-disclosure", title: "EU AI Act Transparency Notice", shortLabel: "EU AI Act Notice", lastUpdated: "2026-12-07" },
};

const EDGE_LEGAL_CONTENT: Record<LegalDocSlug, string> = {
  ownership: "Sovereign Owner & Chief Architect: Ivan Sabo (Basterix / Basterix31, Underground Street colective, Slovakia, EU). Contact: [DOPLNIŤ: legal@auru.space], ID: [DOPLNIŤ: IČO].",
  terms: "Terms of Service for TRINITY (auru.space / auru.dev). Operator: Ivan Sabo ([DOPLNIŤ: Sídlo], [DOPLNIŤ: IČO]). Governed by Slovak and EU law.",
  privacy: "GDPR Notice (Reg. (EU) 2016/679 & Act No. 18/2018 Coll.). Controller: Ivan Sabo ([DOPLNIŤ: gdpr@auru.space]). Rights: access, rectification, erasure, restriction, portability, complaint to ÚOOÚ SR.",
  "ai-disclosure": "EU AI Act Art. 50 Notice: TRINITY is an AI system governed by Ivan Sabo under strict Truth Policy.",
};

export function readLegalDocument(slug: LegalDocSlug) {
  const meta = LEGAL_DOCS[slug];
  const content = EDGE_LEGAL_CONTENT[slug];
  return { meta, content, hasPendingPlaceholders: content.includes("[DOPLNIŤ") };
}
