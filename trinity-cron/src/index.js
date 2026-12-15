/**
 * @module TRINITY_CRON
 * @description Scheduled expiry check worker for D1 commerce subscriptions and domain leases.
 * Enforces Truth Policy 2.1: verifies required bindings explicitly and never reports unverified success.
 */

function jsonOut(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function timingSafeEqualStr(a, b) {
  const encA = new TextEncoder().encode(String(a || ''));
  const encB = new TextEncoder().encode(String(b || ''));
  if (encA.length !== encB.length) return false;
  let diff = 0;
  for (let i = 0; i < encA.length; i++) {
    diff |= encA[i] ^ encB[i];
  }
  return diff === 0;
}

export function isAuthorizedManualTrigger(request, env) {
  const internalCaller = request.headers.get('X-Internal-Caller-Id')?.trim();
  const internalScopes = request.headers.get('X-Internal-Caller-Scopes')?.trim() ?? '';
  if (
    internalCaller &&
    internalScopes
      .split(',')
      .map((s) => s.trim())
      .some((s) => s === 'cron:run' || s === 'owner:*')
  ) {
    return true;
  }

  const configuredToken = env?.CRON_ADMIN_TOKEN || env?.TRINITY_INTERNAL_KEY || '';
  if (!configuredToken) return false;
  const auth = request.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return false;
  return timingSafeEqualStr(auth.slice('Bearer '.length).trim(), configuredToken);
}

function parseAllowedModels(rawJson) {
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : ['workers-ai-fast'];
  } catch {
    return ['workers-ai-fast'];
  }
}

async function syncExpiredSubscriptionKv(pcState, row, nowIso) {
  await pcState.put(
    `tenant:${row.tenant_id}:subscription`,
    JSON.stringify({
      tenantId: row.tenant_id,
      subscriptionId: row.subscription_id,
      plan: row.plan_code,
      status: 'expired',
      monthlyCreditsLimit: row.monthly_credits_limit,
      creditsUsed: row.credits_used,
      allowedModels: parseAllowedModels(row.allowed_models_json),
      currentPeriodEnd: row.current_period_end,
      expiredAt: nowIso,
      updatedAt: nowIso
    }),
    { expirationTtl: 86_400 }
  );
}

async function recordAuditEvent(env, summary) {
  try {
    if (env?.DB) {
      await env.DB.prepare(
        "INSERT INTO ops_events(action, details) VALUES('trinity_cron_expiry_check', ?)"
      )
        .bind(JSON.stringify({
          traceId: summary.traceId,
          expiredSubscriptionsCount: summary.expiredSubscriptionsCount,
          expiredDomainsCount: summary.expiredDomainsCount,
          errorsCount: summary.errors.length,
          checkedAt: summary.checkedAt
        }))
        .run();
    }
  } catch {
    // ops_events may not exist in isolated commerce-only DB fixtures
  }
}

/**
 * Checks D1 subscriptions and tenants for expired periods / domain leases,
 * transitions them to 'expired', and syncs read snapshots into PC_STATE.
 */
export async function runExpiryCheck(env, traceId = crypto.randomUUID(), nowMs = Date.now()) {
  const checkedAt = new Date(nowMs).toISOString();
  const missingBindings = [];
  if (!env?.DB) missingBindings.push('DB');
  if (!env?.PC_STATE) missingBindings.push('PC_STATE');

  if (missingBindings.length > 0) {
    return {
      ok: false,
      verdict: 'DEPENDENCY_UNAVAILABLE',
      traceId,
      checkedAt,
      cutoffIso: checkedAt,
      expiredSubscriptionsCount: 0,
      expiredSubscriptionIds: [],
      expiredDomainsCount: 0,
      expiredDomainTenants: [],
      errors: [`Missing required bindings: ${missingBindings.join(', ')}`]
    };
  }

  const graceHoursRaw = Number(env.GRACE_PERIOD_HOURS ?? '0');
  const graceHours = Number.isFinite(graceHoursRaw) && graceHoursRaw >= 0 ? graceHoursRaw : 0;
  const cutoffMs = nowMs - graceHours * 3600 * 1000;
  const cutoffIso = new Date(cutoffMs).toISOString();

  const errors = [];
  const expiredSubscriptionIds = [];
  const expiredDomainTenants = [];

  // 1. Expire active/trialing subscriptions past current_period_end
  try {
    const expiredSubsRes = await env.DB.prepare(
      `SELECT subscription_id, tenant_id, plan_code, status, monthly_credits_limit, credits_used, allowed_models_json, current_period_end
       FROM subscriptions
       WHERE status IN ('active', 'trialing') AND current_period_end <= ?`
    )
      .bind(cutoffIso)
      .all();

    const expiredSubs = expiredSubsRes?.results ?? [];
    for (const sub of expiredSubs) {
      try {
        await env.DB.prepare(
          `UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE subscription_id = ? AND tenant_id = ?`
        )
          .bind(checkedAt, sub.subscription_id, sub.tenant_id)
          .run();
        await syncExpiredSubscriptionKv(env.PC_STATE, sub, checkedAt);
        expiredSubscriptionIds.push(sub.subscription_id);
      } catch (err) {
        errors.push(`Subscription ${sub.subscription_id} (${sub.tenant_id}): ${err.message}`);
      }
    }
  } catch (err) {
    errors.push(`Subscriptions query failed: ${err.message}`);
  }

  // 2. Expire active custom domain leases past domain_expires_at
  try {
    const expiredDomainsRes = await env.DB.prepare(
      `SELECT tenant_id, custom_domain, domain_lease_status, domain_expires_at
       FROM tenants
       WHERE domain_lease_status = 'active' AND domain_expires_at IS NOT NULL AND domain_expires_at <= ?`
    )
      .bind(cutoffIso)
      .all();

    const expiredDomains = expiredDomainsRes?.results ?? [];
    for (const tenant of expiredDomains) {
      try {
        await env.DB.prepare(
          `UPDATE tenants SET domain_lease_status = 'expired', updated_at = ? WHERE tenant_id = ?`
        )
          .bind(checkedAt, tenant.tenant_id)
          .run();
        expiredDomainTenants.push(tenant.tenant_id);
      } catch (err) {
        errors.push(
          `Domain lease ${tenant.custom_domain ?? 'unknown'} (${tenant.tenant_id}): ${err.message}`
        );
      }
    }
  } catch (err) {
    errors.push(`Tenants domain query failed: ${err.message}`);
  }

  const summary = {
    ok: errors.length === 0,
    verdict: errors.length === 0 ? 'VERIFIED_SUCCESS' : 'FAILED_UNVERIFIED',
    traceId,
    checkedAt,
    cutoffIso,
    expiredSubscriptionsCount: expiredSubscriptionIds.length,
    expiredSubscriptionIds,
    expiredDomainsCount: expiredDomainTenants.length,
    expiredDomainTenants,
    errors
  };

  await env.PC_STATE.put('cron:last_expiry_check', JSON.stringify(summary), {
    expirationTtl: 604_800
  });
  await recordAuditEvent(env, summary);

  return summary;
}

export default {
  async scheduled(_controller, env, ctx) {
    const traceId = `cron-${crypto.randomUUID()}`;
    ctx.waitUntil(runExpiryCheck(env, traceId));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const traceId = request.headers.get('X-Trace-Id')?.trim() || crypto.randomUUID();

    if (request.method === 'GET' && url.pathname === '/health') {
      const dbBound = Boolean(env?.DB);
      const kvBound = Boolean(env?.PC_STATE);
      return jsonOut({
        ok: dbBound && kvBound,
        service: 'trinity-cron',
        traceId,
        bindings: {
          DB: dbBound,
          PC_STATE: kvBound,
          TRINITY: Boolean(env?.TRINITY),
          TRINITY_AUDIT: Boolean(env?.TRINITY_AUDIT),
          TRINITY_SENTINEL: Boolean(env?.TRINITY_SENTINEL)
        }
      }, dbBound && kvBound ? 200 : 503);
    }

    if (request.method === 'POST' && url.pathname === '/cron/run-expiry-check') {
      if (!isAuthorizedManualTrigger(request, env)) {
        return jsonOut(
          {
            ok: false,
            code: 'UNAUTHORIZED',
            message: 'Neoprávnené spustenie cron kontroly.',
            traceId
          },
          401
        );
      }
      const summary = await runExpiryCheck(env, traceId);
      const status = summary.verdict === 'DEPENDENCY_UNAVAILABLE' ? 503 : summary.ok ? 200 : 207;
      return jsonOut(summary, status);
    }

    return jsonOut(
      {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Trasa neexistuje.',
        traceId
      },
      404
    );
  }
};
