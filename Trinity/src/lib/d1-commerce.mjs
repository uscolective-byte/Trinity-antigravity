/**
 * Cloudflare D1 Commerce Core:
 * - Atomic credit deduction with hard quota enforcement (never exceeds monthly_credits_limit)
 * - Usage ledger recording (tokens, credits, estimated micro-EUR cost)
 * - Root Owner (owner:basterix) unlimited bypass with auditability
 * - HMAC-SHA256 payment webhook verification and UNIQUE(provider, external_event_id) idempotency
 */

import { ROOT_OWNER_IDS } from './commercial-crypto.mjs';
import { hmacSha256Hex, timingSafeEqualHex } from './rebuild-service-client.mjs';

const VALID_PRODUCT_TYPES = Object.freeze(new Set(['ai_assistant', 'domain_lease', 'automation_step']));
const VALID_PROVIDERS = Object.freeze(new Set(['paypal', 'revolut', 'stripe', 'manual_owner']));

function isoNow(nowMs = Date.now()) {
  return new Date(nowMs).toISOString();
}

function assertPositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`${fieldName} must be a non-negative integer.`);
  }
  return num;
}

/**
 * Atomically deducts credits from an active tenant subscription and records a usage_ledger entry.
 * Root Owner (owner:basterix) bypasses quota limits and incurs zero credit deduction.
 */
export async function deductCreditsAndRecordUsage(db, params) {
  if (!db || typeof db.prepare !== 'function') {
    throw new Error('A valid D1Database binding is required.');
  }

  const tenantId = String(params?.tenantId || '').trim();
  const subscriptionId = params?.subscriptionId ? String(params.subscriptionId).trim() : null;
  const traceId = String(params?.traceId || crypto.randomUUID()).trim();
  const callerId = String(params?.callerId || '').trim();
  const productType = String(params?.productType || 'ai_assistant').trim();
  const modelUsed = params?.modelUsed ? String(params.modelUsed).trim() : null;
  const inputTokens = assertPositiveInt(params?.inputTokens ?? 0, 'inputTokens');
  const outputTokens = assertPositiveInt(params?.outputTokens ?? 0, 'outputTokens');
  const creditsToCharge = assertPositiveInt(params?.creditsToCharge ?? 1, 'creditsToCharge');
  const estimatedCostMicroEur = assertPositiveInt(params?.estimatedCostMicroEur ?? 0, 'estimatedCostMicroEur');
  const nowIso = isoNow(params?.nowMs);
  const usageId = `usg_${crypto.randomUUID()}`;

  if (!callerId) {
    throw new Error('callerId is required.');
  }
  if (!VALID_PRODUCT_TYPES.has(productType)) {
    throw new Error(`Unsupported productType '${productType}'.`);
  }

  // Root Owner bypass: unlimited access, zero credits charged, optional usage log when tenant row exists.
  if (ROOT_OWNER_IDS.has(callerId)) {
    if (tenantId) {
      const existingTenant = await db
        .prepare('SELECT tenant_id FROM tenants WHERE tenant_id = ?1')
        .bind(tenantId)
        .first();
      if (existingTenant) {
        await db
          .prepare(
            `INSERT INTO usage_ledger (
              usage_id, tenant_id, subscription_id, trace_id, caller_id,
              product_type, model_used, input_tokens, output_tokens,
              credits_charged, estimated_cost_micro_eur, status, created_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, ?10, 'succeeded', ?11)`,
          )
          .bind(
            usageId,
            tenantId,
            subscriptionId,
            traceId,
            callerId,
            productType,
            modelUsed,
            inputTokens,
            outputTokens,
            estimatedCostMicroEur,
            nowIso,
          )
          .run();
      }
    }
    return {
      ok: true,
      role: 'ROOT_OWNER',
      usageId,
      creditsCharged: 0,
      remainingCredits: null,
      status: 'succeeded',
      traceId,
    };
  }

  if (!tenantId) {
    return {
      ok: false,
      role: 'TENANT',
      code: 'TENANT_NOT_FOUND',
      message: 'Tenant identifier (tenantId) is required.',
      usageId: null,
      creditsCharged: 0,
      remainingCredits: 0,
      status: 'blocked_quota',
      traceId,
    };
  }

  const tenantRow = await db
    .prepare('SELECT tenant_id, status FROM tenants WHERE tenant_id = ?1')
    .bind(tenantId)
    .first();

  if (!tenantRow || tenantRow.status !== 'active') {
    return {
      ok: false,
      role: 'TENANT',
      code: tenantRow ? 'TENANT_INACTIVE' : 'TENANT_NOT_FOUND',
      message: tenantRow
        ? `Tenant '${tenantId}' is not active (status: ${tenantRow.status}).`
        : `Tenant '${tenantId}' does not exist.`,
      usageId: null,
      creditsCharged: 0,
      remainingCredits: 0,
      status: 'blocked_quota',
      traceId,
    };
  }

  // Locate target active subscription if subscriptionId was not explicitly provided.
  let subRow;
  if (subscriptionId) {
    subRow = await db
      .prepare(
        `SELECT subscription_id, status, monthly_credits_limit, credits_used, allowed_models_json
         FROM subscriptions
         WHERE subscription_id = ?1 AND tenant_id = ?2`,
      )
      .bind(subscriptionId, tenantId)
      .first();
  } else {
    subRow = await db
      .prepare(
        `SELECT subscription_id, status, monthly_credits_limit, credits_used, allowed_models_json
         FROM subscriptions
         WHERE tenant_id = ?1 AND status = 'active'
         ORDER BY current_period_end DESC
         LIMIT 1`,
      )
      .bind(tenantId)
      .first();
  }

  if (!subRow || subRow.status !== 'active') {
    await db
      .prepare(
        `INSERT INTO usage_ledger (
          usage_id, tenant_id, subscription_id, trace_id, caller_id,
          product_type, model_used, input_tokens, output_tokens,
          credits_charged, estimated_cost_micro_eur, status, created_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, 0, 'blocked_quota', ?10)`,
      )
      .bind(
        usageId,
        tenantId,
        subRow?.subscription_id ?? null,
        traceId,
        callerId,
        productType,
        modelUsed,
        inputTokens,
        outputTokens,
        nowIso,
      )
      .run();

    return {
      ok: false,
      role: 'TENANT',
      code: 'SUBSCRIPTION_INACTIVE',
      message: `No active subscription found for tenant '${tenantId}'.`,
      usageId,
      creditsCharged: 0,
      remainingCredits: 0,
      status: 'blocked_quota',
      traceId,
    };
  }

  if (modelUsed) {
    let allowedModels = [];
    try {
      const parsed = JSON.parse(subRow.allowed_models_json || '[]');
      if (Array.isArray(parsed)) allowedModels = parsed;
    } catch {
      allowedModels = [];
    }
    if (allowedModels.length > 0 && !allowedModels.includes(modelUsed)) {
      await db
        .prepare(
          `INSERT INTO usage_ledger (
            usage_id, tenant_id, subscription_id, trace_id, caller_id,
            product_type, model_used, input_tokens, output_tokens,
            credits_charged, estimated_cost_micro_eur, status, created_at
          ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, 0, 'blocked_quota', ?10)`,
        )
        .bind(
          usageId,
          tenantId,
          subRow.subscription_id,
          traceId,
          callerId,
          productType,
          modelUsed,
          inputTokens,
          outputTokens,
          nowIso,
        )
        .run();

      return {
        ok: false,
        role: 'TENANT',
        code: 'MODEL_NOT_ALLOWED',
        message: `Model '${modelUsed}' is not permitted by subscription '${subRow.subscription_id}'.`,
        usageId,
        creditsCharged: 0,
        remainingCredits: Math.max(0, subRow.monthly_credits_limit - subRow.credits_used),
        status: 'blocked_quota',
        traceId,
      };
    }
  }

  // Atomic guarded UPDATE: only succeeds when active and remaining quota is sufficient.
  const updateRes = await db
    .prepare(
      `UPDATE subscriptions
       SET credits_used = credits_used + ?1,
           updated_at = ?2
       WHERE subscription_id = ?3
         AND tenant_id = ?4
         AND status = 'active'
         AND (credits_used + ?1) <= monthly_credits_limit`,
    )
    .bind(creditsToCharge, nowIso, subRow.subscription_id, tenantId)
    .run();

  const changedRows = Number(updateRes?.meta?.changes ?? 0);

  if (changedRows === 0) {
    const latest = await db
      .prepare('SELECT monthly_credits_limit, credits_used FROM subscriptions WHERE subscription_id = ?1')
      .bind(subRow.subscription_id)
      .first();

    await db
      .prepare(
        `INSERT INTO usage_ledger (
          usage_id, tenant_id, subscription_id, trace_id, caller_id,
          product_type, model_used, input_tokens, output_tokens,
          credits_charged, estimated_cost_micro_eur, status, created_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, 0, 'blocked_quota', ?10)`,
      )
      .bind(
        usageId,
        tenantId,
        subRow.subscription_id,
        traceId,
        callerId,
        productType,
        modelUsed,
        inputTokens,
        outputTokens,
        nowIso,
      )
      .run();

    const remaining = latest
      ? Math.max(0, Number(latest.monthly_credits_limit) - Number(latest.credits_used))
      : 0;

    return {
      ok: false,
      role: 'TENANT',
      code: 'QUOTA_EXCEEDED',
      message: `Monthly credit quota exceeded for tenant '${tenantId}' (remaining: ${remaining}, requested: ${creditsToCharge}).`,
      usageId,
      creditsCharged: 0,
      remainingCredits: remaining,
      status: 'blocked_quota',
      traceId,
    };
  }

  await db
    .prepare(
      `INSERT INTO usage_ledger (
        usage_id, tenant_id, subscription_id, trace_id, caller_id,
        product_type, model_used, input_tokens, output_tokens,
        credits_charged, estimated_cost_micro_eur, status, created_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 'succeeded', ?12)`,
    )
    .bind(
      usageId,
      tenantId,
      subRow.subscription_id,
      traceId,
      callerId,
      productType,
      modelUsed,
      inputTokens,
      outputTokens,
      creditsToCharge,
      estimatedCostMicroEur,
      nowIso,
    )
    .run();

  const updated = await db
    .prepare('SELECT monthly_credits_limit, credits_used FROM subscriptions WHERE subscription_id = ?1')
    .bind(subRow.subscription_id)
    .first();

  return {
    ok: true,
    role: 'TENANT',
    usageId,
    subscriptionId: subRow.subscription_id,
    creditsCharged: creditsToCharge,
    remainingCredits: updated
      ? Math.max(0, Number(updated.monthly_credits_limit) - Number(updated.credits_used))
      : 0,
    status: 'succeeded',
    traceId,
  };
}

/**
 * Verifies an HMAC-SHA256 signed payment webhook and applies it idempotently
 * using UNIQUE(provider, external_event_id) in payment_events.
 */
export async function processPaymentWebhook(db, params) {
  if (!db || typeof db.prepare !== 'function') {
    throw new Error('A valid D1Database binding is required.');
  }

  const provider = String(params?.provider || '').trim().toLowerCase();
  const webhookSecret = String(params?.webhookSecret || '');
  const rawBody = typeof params?.rawBody === 'string' ? params.rawBody : '';
  const signatureHex = String(params?.signatureHex || '').trim();
  const nowIso = isoNow(params?.nowMs);

  if (!VALID_PROVIDERS.has(provider)) {
    return { ok: false, code: 'INVALID_PROVIDER', message: `Unsupported billing provider '${provider}'.` };
  }
  if (webhookSecret.length < 16 || !signatureHex || !rawBody) {
    return { ok: false, code: 'INVALID_SIGNATURE', message: 'Missing webhook secret, signature, or raw body.' };
  }

  const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);
  const signatureValid = timingSafeEqualHex(expectedSig, signatureHex);

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { ok: false, code: 'INVALID_WEBHOOK_JSON', message: 'Malformed webhook JSON payload.' };
  }

  const externalEventId = String(payload?.externalEventId || payload?.id || '').trim();
  const eventType = String(payload?.eventType || payload?.type || '').trim();
  const tenantId = payload?.tenantId ? String(payload.tenantId).trim() : null;
  const subscriptionId = payload?.subscriptionId ? String(payload.subscriptionId).trim() : null;
  const amountCents = Math.max(0, Math.floor(Number(payload?.amountCents ?? 0)));
  const currency = String(payload?.currency || 'EUR').trim().toUpperCase();
  const creditTopUp = Math.max(0, Math.floor(Number(payload?.creditTopUp ?? 0)));
  const domainLeaseDays = Math.max(0, Math.floor(Number(payload?.domainLeaseDays ?? 0)));

  if (!externalEventId || !eventType) {
    return { ok: false, code: 'MISSING_EVENT_FIELDS', message: 'Webhook requires externalEventId and eventType.' };
  }

  const eventId = `pay_${crypto.randomUUID()}`;

  if (!signatureValid) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO payment_events (
          event_id, provider, external_event_id, tenant_id, subscription_id,
          event_type, amount_cents, currency, signature_valid,
          processing_status, error_message, raw_payload_json, received_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, 'failed', 'Invalid webhook HMAC signature', ?9, ?10)`,
      )
      .bind(
        eventId,
        provider,
        externalEventId,
        tenantId,
        subscriptionId,
        eventType,
        amountCents,
        currency,
        rawBody,
        nowIso,
      )
      .run();

    return { ok: false, code: 'INVALID_SIGNATURE', message: 'Webhook HMAC-SHA256 signature verification failed.' };
  }

  // Idempotent insert guarded by UNIQUE(provider, external_event_id).
  const insertRes = await db
    .prepare(
      `INSERT OR IGNORE INTO payment_events (
        event_id, provider, external_event_id, tenant_id, subscription_id,
        event_type, amount_cents, currency, signature_valid,
        processing_status, raw_payload_json, received_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, 'received', ?9, ?10)`,
    )
    .bind(
      eventId,
      provider,
      externalEventId,
      tenantId,
      subscriptionId,
      eventType,
      amountCents,
      currency,
      rawBody,
      nowIso,
    )
    .run();

  const insertedRows = Number(insertRes?.meta?.changes ?? 0);
  if (insertedRows === 0) {
    return {
      ok: true,
      idempotentReplay: true,
      provider,
      externalEventId,
      message: 'Duplicate webhook event ignored idempotently.',
    };
  }

  let appliedCredits = 0;
  let domainActivated = false;

  if (subscriptionId && creditTopUp > 0) {
    const subUpdate = await db
      .prepare(
        `UPDATE subscriptions
         SET monthly_credits_limit = monthly_credits_limit + ?1,
             status = 'active',
             updated_at = ?2
         WHERE subscription_id = ?3`,
      )
      .bind(creditTopUp, nowIso, subscriptionId)
      .run();
    if (Number(subUpdate?.meta?.changes ?? 0) > 0) {
      appliedCredits = creditTopUp;
    }
  }

  if (tenantId && domainLeaseDays > 0) {
    const expiresAt = isoNow((params?.nowMs ?? Date.now()) + domainLeaseDays * 86_400_000);
    const domainUpdate = await db
      .prepare(
        `UPDATE tenants
         SET domain_lease_status = 'active',
             domain_expires_at = ?1,
             updated_at = ?2
         WHERE tenant_id = ?3`,
      )
      .bind(expiresAt, nowIso, tenantId)
      .run();
    domainActivated = Number(domainUpdate?.meta?.changes ?? 0) > 0;
  }

  await db
    .prepare(
      `UPDATE payment_events
       SET processing_status = 'applied',
           processed_at = ?1
       WHERE event_id = ?2`,
    )
    .bind(nowIso, eventId)
    .run();

  return {
    ok: true,
    idempotentReplay: false,
    eventId,
    provider,
    externalEventId,
    appliedCredits,
    domainActivated,
  };
}
