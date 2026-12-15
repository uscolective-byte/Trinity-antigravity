import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { deductCreditsAndRecordUsage, processPaymentWebhook } from '../src/lib/d1-commerce.mjs';
import { hmacSha256Hex } from '../src/lib/service-client.mjs';

const WEBHOOK_SECRET = 'test-payment-webhook-secret-32-chars-min';
const root = new URL('../', import.meta.url);

function splitSqlStatements(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.replace(/--[^\r\n]*/g, '').trim())
    .filter(Boolean);
}

async function createLocalD1() {
  const mf = new Miniflare({
    host: '127.0.0.1',
    port: 0,
    workers: [
      {
        config: {
          name: 'd1-commerce-test',
          compatibilityDate: '2026-12-14',
          manifest: {
            mainModule: 'index.mjs',
            modulesRoot: fileURLToPath(root),
            modules: {
              'index.mjs': {
                type: 'esm',
                contents: 'export default { fetch() { return new Response("ok"); } };',
              },
            },
          },
          env: {
            DB: { type: 'd1', id: `trinity-rebuild-d1-${crypto.randomUUID()}` },
          },
        },
      },
    ],
  });
  const db = await mf.getD1Database('DB', 'd1-commerce-test');
  const m1 = await readFile(new URL('../migrations/0001_commerce_core.sql', import.meta.url), 'utf8');
  const m2 = await readFile(new URL('../migrations/0002_seed_root_owner.sql', import.meta.url), 'utf8');

  for (const stmt of [...splitSqlStatements(m1), ...splitSqlStatements(m2)]) {
    await db.prepare(stmt).run();
  }
  return { mf, db };
}

test('real local D1 via Miniflare applies 0001_commerce_core + 0002_seed_root_owner and enforces Root Owner vs Tenant atomic quotas', async () => {
  const { mf, db } = await createLocalD1();
  try {
    // 1. Verify Root Owner seed exists
    const ownerTenant = await db.prepare('SELECT tenant_id, owner_user_id, custom_domain FROM tenants WHERE tenant_id = ?1')
      .bind('owner-basterix')
      .first();
    assert.equal(ownerTenant.owner_user_id, 'owner:basterix');
    assert.equal(ownerTenant.custom_domain, 'auru.space');

    // 2. Verify CHECK constraint rejects invalid plan_code
    await assert.rejects(() => db.prepare(
      `INSERT INTO subscriptions (
        subscription_id, tenant_id, plan_code, status, billing_provider,
        monthly_credits_limit, credits_used, current_period_start, current_period_end
      ) VALUES ('sub-bad', 'owner-basterix', 'invalid_plan', 'active', 'paypal', 100, 0, '2026-01-01T00:00:00Z', '2026-12-31T00:00:00Z')`,
    ).run());

    // 3. Root Owner bypass charges 0 credits and records succeeded usage
    const ownerRes = await deductCreditsAndRecordUsage(db, {
      tenantId: 'owner-basterix',
      subscriptionId: 'sub-root-basterix',
      traceId: 'trace-owner-1',
      callerId: 'owner:basterix',
      modelUsed: 'claude-sonnet-deep',
      inputTokens: 400,
      outputTokens: 600,
      creditsToCharge: 50,
      estimatedCostMicroEur: 9520,
    });
    assert.equal(ownerRes.ok, true);
    assert.equal(ownerRes.role, 'ROOT_OWNER');
    assert.equal(ownerRes.creditsCharged, 0);

    // 4. Create paying tenant with strict 10-credit quota
    await db.prepare(
      `INSERT INTO tenants (tenant_id, owner_user_id, company_name, contact_email, status)
       VALUES ('tenant-acme', 'user-acme', 'Acme Corp', 'billing@acme.test', 'active')`,
    ).run();
    await db.prepare(
      `INSERT INTO subscriptions (
        subscription_id, tenant_id, plan_code, status, billing_provider,
        monthly_credits_limit, credits_used, allowed_models_json,
        current_period_start, current_period_end
      ) VALUES (
        'sub-acme-1', 'tenant-acme', 'starter', 'active', 'paypal',
        10, 0, '["workers-ai-fast"]',
        '2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z'
      )`,
    ).run();

    // Disallowed model is blocked without mutating credits_used
    const badModel = await deductCreditsAndRecordUsage(db, {
      tenantId: 'tenant-acme',
      subscriptionId: 'sub-acme-1',
      traceId: 'trace-acme-model',
      callerId: 'tenant:acme',
      modelUsed: 'claude-sonnet-deep',
      creditsToCharge: 4,
    });
    assert.equal(badModel.ok, false);
    assert.equal(badModel.code, 'MODEL_NOT_ALLOWED');

    // Concurrent atomic deductions: 4 requests x 3 credits against limit 10 -> at most 3 succeed (9 credits), 1 blocked
    const concurrent = await Promise.all([1, 2, 3, 4].map((i) => deductCreditsAndRecordUsage(db, {
      tenantId: 'tenant-acme',
      subscriptionId: 'sub-acme-1',
      traceId: `trace-acme-c${i}`,
      callerId: 'tenant:acme',
      modelUsed: 'workers-ai-fast',
      inputTokens: 120,
      outputTokens: 80,
      creditsToCharge: 3,
      estimatedCostMicroEur: 4,
    })));

    const succeeded = concurrent.filter((r) => r.ok);
    const blocked = concurrent.filter((r) => !r.ok);
    assert.equal(succeeded.length, 3);
    assert.equal(blocked.length, 1);
    assert.equal(blocked[0].code, 'QUOTA_EXCEEDED');
    assert.equal(blocked[0].status, 'blocked_quota');

    const subAfter = await db.prepare('SELECT credits_used, monthly_credits_limit FROM subscriptions WHERE subscription_id = ?1')
      .bind('sub-acme-1')
      .first();
    assert.equal(subAfter.credits_used, 9);

    const ledgerRows = await db.prepare('SELECT status, credits_charged FROM usage_ledger WHERE tenant_id = ?1')
      .bind('tenant-acme')
      .all();
    assert.equal(ledgerRows.results.length, 5); // 1 bad model + 3 succeeded + 1 quota blocked
  } finally {
    await mf.dispose();
  }
});

test('real local D1 verifies HMAC payment webhooks and enforces UNIQUE(provider, external_event_id) idempotency', async () => {
  const { mf, db } = await createLocalD1();
  try {
    await db.prepare(
      `INSERT INTO tenants (tenant_id, owner_user_id, company_name, contact_email, status, custom_domain, domain_lease_status)
       VALUES ('tenant-beta', 'user-beta', 'Beta Ltd', 'ops@beta.test', 'active', 'beta.auru.space', 'pending')`,
    ).run();
    await db.prepare(
      `INSERT INTO subscriptions (
        subscription_id, tenant_id, plan_code, status, billing_provider,
        monthly_credits_limit, credits_used, current_period_start, current_period_end
      ) VALUES (
        'sub-beta-1', 'tenant-beta', 'pro', 'past_due', 'revolut',
        100, 100, '2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z'
      )`,
    ).run();

    const rawBody = JSON.stringify({
      externalEventId: 'rev_evt_20261214_001',
      eventType: 'payment.completed',
      tenantId: 'tenant-beta',
      subscriptionId: 'sub-beta-1',
      amountCents: 4900,
      currency: 'EUR',
      creditTopUp: 500,
      domainLeaseDays: 30,
    });

    // Invalid signature is rejected and does NOT credit tenant
    const badSig = await processPaymentWebhook(db, {
      provider: 'revolut',
      webhookSecret: WEBHOOK_SECRET,
      rawBody,
      signatureHex: '0'.repeat(64),
    });
    assert.equal(badSig.ok, false);
    assert.equal(badSig.code, 'INVALID_SIGNATURE');

    // Note: use a fresh externalEventId for valid delivery so failed audit row doesn't collide
    const validRawBody = JSON.stringify({
      externalEventId: 'rev_evt_20261214_002',
      eventType: 'payment.completed',
      tenantId: 'tenant-beta',
      subscriptionId: 'sub-beta-1',
      amountCents: 4900,
      currency: 'EUR',
      creditTopUp: 500,
      domainLeaseDays: 30,
    });
    const validSig = await hmacSha256Hex(WEBHOOK_SECRET, validRawBody);

    const first = await processPaymentWebhook(db, {
      provider: 'revolut',
      webhookSecret: WEBHOOK_SECRET,
      rawBody: validRawBody,
      signatureHex: validSig,
    });
    assert.equal(first.ok, true);
    assert.equal(first.idempotentReplay, false);
    assert.equal(first.appliedCredits, 500);
    assert.equal(first.domainActivated, true);

    // Second delivery of the exact same webhook event is ignored idempotently (no double credit)
    const replay = await processPaymentWebhook(db, {
      provider: 'revolut',
      webhookSecret: WEBHOOK_SECRET,
      rawBody: validRawBody,
      signatureHex: validSig,
    });
    assert.equal(replay.ok, true);
    assert.equal(replay.idempotentReplay, true);

    const sub = await db.prepare('SELECT status, monthly_credits_limit FROM subscriptions WHERE subscription_id = ?1')
      .bind('sub-beta-1')
      .first();
    assert.equal(sub.status, 'active');
    assert.equal(sub.monthly_credits_limit, 600); // 100 + 500 once, NOT 1100

    const tenant = await db.prepare('SELECT domain_lease_status, domain_expires_at FROM tenants WHERE tenant_id = ?1')
      .bind('tenant-beta')
      .first();
    assert.equal(tenant.domain_lease_status, 'active');
    assert.ok(tenant.domain_expires_at);
  } finally {
    await mf.dispose();
  }
});
