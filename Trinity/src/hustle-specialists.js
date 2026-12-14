import { z } from 'zod';
import { readJSON } from './security.js';
import { findUnsupportedActionClaims } from './truth.js';

const mode = z.enum(['code', 'proposal']);
const reference = z.string().regex(/^[A-Za-z0-9._:-]{1,120}$/);
const planInput = z.object({ mode, offer_id: reference.optional() }).strict();
const reviewInput = z.object({ mode, output: z.string().trim().min(1).max(24000) }).strict();
const outreachInput = z.object({
  channel: z.enum(['email', 'linkedin']),
  contact_id: reference,
  consent_ref: reference.optional(),
  consent_channel: z.enum(['email', 'linkedin']).optional(),
  suppressed: z.boolean(),
  already_contacted: z.boolean(),
  draft: z.string().trim().min(1).max(4000)
}).strict();

const rules = {
  planner: [planInput, (data) => ({
    mode: data.mode, offer_id: data.offer_id ?? null,
    steps: data.mode === 'code'
      ? ['inspect_provided_source', 'prepare_implementation_draft', 'review_acceptance_checks']
      : ['confirm_scope', 'prepare_proposal_draft', 'review_terms'],
    external_execution: false
  })],
  reviewer: [reviewInput, (data) => ({
    verdict: findUnsupportedActionClaims(data.output, []).length ? 'blocked' : 'owner_review_required',
    checked: 'unsupported_action_claims',
    external_execution: false
  })],
  outreach: [outreachInput, (data) => {
    const blockers = [];
    if (!data.consent_ref || data.consent_channel !== data.channel) blockers.push('missing_channel_consent');
    if (data.suppressed) blockers.push('suppressed');
    if (data.already_contacted) blockers.push('duplicate');
    if (findUnsupportedActionClaims(data.draft, []).length) blockers.push('unsupported_action_claim');
    return { contact_id: data.contact_id, channel: data.channel, blockers,
      verdict: blockers.length ? 'blocked' : 'owner_review_required',
      inputs_are_claims_not_verified_records: true,
      sent: false, dispatch_enabled: false };
  }]
};

export function createHustleSpecialist(role) {
  const [schema, run] = rules[role];
  return { async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const service = 'trinity-hustle-' + role;
    const respond = (body, status = 200) =>
      Response.json({ service, contract: 'hustle-specialist-v1', ...body }, { status, headers: { 'Cache-Control': 'no-store' } });
    if (url.hostname !== 'specialist.internal') return respond({ ok: false }, 404);
    if (path === '/health' && request.method === 'GET') return respond({ ok: true, dispatch_enabled: false });
    if (path !== '/evaluate' || request.method !== 'POST') return respond({ ok: false }, 404);
    try {
      const parsed = schema.safeParse(await readJSON(request, 30000));
      return parsed.success ? respond({ ok: true, ...run(parsed.data) }) : respond({ ok: false, error: 'Invalid input.' }, 400);
    } catch (error) {
      return respond({ ok: false }, error.status === 413 ? 413 : 400);
    }
  } };
}
