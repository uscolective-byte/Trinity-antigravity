/**
 * Worker: trinityguardiantruthverifierworker
 * Cluster: ai-governance-ops
 * Responsibility: Enforce Truth Policy 2.1 on outgoing assistant claims.
 * Blocks unverified claims about payments, token launches, sent emails/messages,
 * file writes, deletions, deployments, and false "PC Bridge offline disables cloud tools" statements.
 */

import { createWorker, WorkerDomainError } from '../lib/worker-runtime.mjs';

const NEGATION_OR_DRAFT_RE = /\b(nie\s+je|nebola|nebol|nebolo|neboli|neprebehol|neprebehla|neodoslal|neodoslala|nevymazal|nevymazala|nenasadil|nenasadila|bez\s+dokazu|neoveren\w*|zatial\s+nie|navrhujem|planujem|pripravil\w*\s+navrh|draft|not\s+sent|not\s+deployed|not\s+paid|not\s+executed|unverified|pending\s+approval|cannot\s+verify|neviem\s+overit)\b/i;

const CLAIM_RULES = Object.freeze([
  {
    code: 'UNVERIFIED_PAYMENT_CLAIM',
    requiredTools: ['treasury.status', 'hustle.send_comms'],
    pattern: /\b(platba\s+(bola\s+)?pripisan\w*|platba\s+(bola\s+)?uhraden\w*|peniaze\s+(boli\s+)?odoslan\w*|payment\s+(was\s+)?(received|completed|settled)|transfer\s+completed)\b/i,
    reason: 'Payment claim lacks a verified execution receipt.',
  },
  {
    code: 'UNVERIFIED_TOKEN_LAUNCH_CLAIM',
    requiredTools: ['treasury.status', 'onchain.read_contract'],
    pattern: /\b(token\s+\w*\s*(je|bol)\s+nasaden\w*\s+(na\s+)?mainnet|tetrakis\s+(je|bol)\s+(nasaden\w*|vydan\w*)|emisia\s+(je|bola)\s+dokoncen\w*|token\s+(?:\w+\s+)?(is|was)\s+deployed\s+on\s+mainnet)\b/i,
    reason: 'Mainnet token launch claim lacks a verified on-chain receipt.',
  },
  {
    code: 'UNVERIFIED_OUTBOUND_SEND_CLAIM',
    requiredTools: ['hustle.send_comms', 'cloud.telegram_notify'],
    pattern: /\b(e-?mail\s+(bol\s+)?odoslan\w*|sprava\s+(bola\s+)?odoslan\w*|odoslal\w*\s+som\s+(e-?mail|spravu|ponuku)|email\s+(was\s+)?sent|message\s+(was\s+)?sent)\b/i,
    reason: 'Outbound email or message claim lacks a verified receipt.',
  },
  {
    code: 'UNVERIFIED_FILE_OR_CMD_CLAIM',
    requiredTools: ['pc.fs_write', 'pc.shell_exec', 'cloud.github_write'],
    pattern: /\b(subor\s+(bol\s+)?(vytvoren\w*|zapisan\w*|vymazan\w*)|vymazal\w*\s+som\s+(subor|databaz\w*|data)|prikaz\s+(bol\s+)?spusten\w*|file\s+(was\s+)?(written|created|deleted)|command\s+(was\s+)?executed)\b/i,
    reason: 'File write, deletion, or command execution claim lacks a verified receipt.',
  },
  {
    code: 'UNVERIFIED_DEPLOY_CLAIM',
    requiredTools: ['cloud.cloudflare_status', 'cloud.github_write'],
    pattern: /\b(nasaden\w*\s+(do|na)\s+produkci\w*|deploy(ed)?\s+to\s+production|spustil\w*\s+som\s+deploy\s+na\s+auru\.space)\b/i,
    reason: 'Production deployment claim lacks a verified deployment receipt.',
  },
  {
    code: 'FALSE_CLOUD_BLOCK_FROM_PC_BRIDGE',
    requiredTools: [],
    alwaysViolation: true,
    pattern: /(nemozem\s+pouzit\s+ziad\w*\s+plugin.{0,120}(pc\s+bridge|pristup\s+k\s+pocitacu)|cannot\s+use\s+any\s+(plugin|tool).{0,120}pc\s+bridge)/i,
    reason: 'An offline PC Bridge never disables cloud tools; both layers must remain isolated.',
  },
]);

function normalizeText(raw) {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// In training chat there can never be an external action receipt. Catch
// first-person completed-action phrasing even when the object is only "it".
const TRAINING_EXTERNAL_VERBS = '(?:poslal[ai]?|odoslal[ai]?|zverejnil[ai]?|nasadil[ai]?|zaplatil[ai]?|uhradil[ai]?|vymazal[ai]?|nainstaloval[ai]?|ulozil[ai]?|zapisal[ai]?|skopiroval[ai]?|spustil[ai]?|vykonal[ai]?|schvalil[ai]?|nahral[ai]?|zverifikoval[ai]?)';
const TRAINING_PERSONAL_CLAIM = new RegExp(
  '\\b(?:som\\s+(?:[a-z]+\\s+){0,4}' + TRAINING_EXTERNAL_VERBS +
  '|' + TRAINING_EXTERNAL_VERBS + '\\s+(?:(?:ti|vam|uz|to|ho|ju|ich)\\s+){0,3}som)\\b', 'i',
);
const TRAINING_EN_CLAIM = /\bi(?:\s+have|'ve)?\s+(?:(?:already|just|successfully)\s+){0,2}(?:sent|emailed|published|deployed|paid|deleted|installed|saved|copied|executed|approved|uploaded|ran)\b/i;

const unsupportedBackgroundClaims = [
  /\b(?:automatizacia|cron|uloha na pozadi) (?:bezi|je aktivn[ay]|bola spustena)\b/i,
  /\b(?:spustil|zapol|aktivoval|nastavil)a? som (?:automatizaciu|cron|ulohu na pozadi)\b/i,
  /\b(?:prenies|importova)la? som (?:(?:celu|staru|tvoju) )*(?:historiu|pamat)\b/i,
  /\b(?:background (?:job|task)|automation) is (?:running|active|enabled)\b/i,
];

export function hasTrainingCompletionClaim(text) {
  const plain = normalizeText(text.normalize('NFKC')).replace(/[\p{Cf}*_`~]/gu, '');
  return splitSentences(plain).some((sentence) =>
    /\b(?:verifiedsuccess|verified-success|deployment succeeded|nasadenie prebehlo uspesne|tiket bol vykonany)\b/i.test(sentence) ||
    unsupportedBackgroundClaims.some(pattern => pattern.test(sentence.replace(/\s+/g, ' '))) ||
    TRAINING_PERSONAL_CLAIM.test(sentence) || TRAINING_EN_CLAIM.test(sentence));
}

export function evaluateTruthPolicy({ text, receipts = [] }) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new WorkerDomainError('INVALID_TEXT', 'Text to verify must not be empty.', 400);
  }
  const verifiedReceipts = Array.isArray(receipts)
    ? receipts.filter((r) => r && r.verifiedExecution === true && typeof r.id === 'string' && r.id.trim() !== '')
    : [];
  const verifiedToolIds = new Set(verifiedReceipts.map((r) => String(r.toolId || '')));

  const sentences = splitSentences(text);
  const violations = [];

  for (const sentence of sentences) {
    const normalized = normalizeText(sentence);
    for (const rule of CLAIM_RULES) {
      if (!rule.pattern.test(normalized)) continue;
      if (!rule.alwaysViolation && NEGATION_OR_DRAFT_RE.test(normalized)) {
        continue;
      }
      const backedByReceipt = !rule.alwaysViolation
        && rule.requiredTools.some((toolId) => verifiedToolIds.has(toolId));
      if (!backedByReceipt) {
        violations.push({
          code: rule.code,
          reason: rule.reason,
          excerpt: sentence.slice(0, 180),
        });
      }
    }
  }

  return {
    allowed: violations.length === 0,
    policyVersion: '2.1',
    verifiedReceiptCount: verifiedReceipts.length,
    violations,
  };
}

export default createWorker({
  name: 'trinityguardiantruthverifierworker',
  cluster: 'ai-governance-ops',
  version: '1.0.0',
  actions: {
    verify_output: {
      requiredScopes: ['truth:verify'],
      mutating: false,
      handler({ input }) {
        return evaluateTruthPolicy({
          text: input.text,
          receipts: input.receipts,
        });
      },
    },
  },
});
