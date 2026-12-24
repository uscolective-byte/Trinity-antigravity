// These profiles are selected only from server-owned context, never request JSON.
export const codingCommand = /^\/(?:coding|kodovanie)(?:\s|$)/iu;
export const codingDraftEnabled = (env) =>
  env?.REBUILD_MODE === 'access-portal' && env?.VERIFIED_FOUNDING_OWNER === true &&
  env?.CODING_DRAFT_MODE === true;
export const chatBounds = (coding = false) => coding === true
  ? { timeoutMs: 45_000, maxTokens: 2_048, maxAnswerLength: 16_000 }
  : { timeoutMs: 8_000, maxTokens: 512, maxAnswerLength: 8_000 };
export const codingDraftLabel = 'Coding draft / Návrh kódu (not run or independently tested).\n\n';
