import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { runExpiryCheck } from '../src/index.js';

function createMockKv() {
  const store = new Map();
  return {
    store,
    async put(key, value, opts) {
      store.set(key, { value, opts });
    },
    async get(key) {
      return store.get(key)?.value ?? null;
    }
  };
}

function createMockDb({ subs = [], tenants = [] } = {}) {
  const updates = [];
  return {
    updates,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async all() {
              if (sql.includes('FROM subscriptions')) {
                const cutoff = args[0];
                return {
                  results: subs.filter(
                    (s) => (s.status === 'active' || s.status === 'trialing') && s.current_period_end <= cutoff
                  )
                };
              }
              if (sql.includes('FROM tenants')) {
                const cutoff = args[0];
                return {
                  results: tenants.filter(
                    (t) => t.domain_lease_status === 'active' && t.domain_expires_at && t.domain_expires_at <= cutoff
                  )
                };
              }
              return { results: [] };
            },
            async run() {
              updates.push({ sql, args });
              return { success: true };
            }
          };
        }
      };
    }
  };
}

test('runExpiryCheck returns DEPENDENCY_UNAVAILABLE when bindings are missing', async () => {
  const res = await runExpiryCheck({});
  assert.equal(res.ok, false);
  assert.equal(res.verdict, 'DEPENDENCY_UNAVAILABLE');
  assert.match(res.errors[0], /DB, PC_STATE/);
});

test('runExpiryCheck expires past-due subscriptions and domain leases and syncs PC_STATE', async () => {
  const nowMs = Date.parse('2026-12-15T12:00:00Z');
  const kv = createMockKv();
  const db = createMockDb({
    subs: [
      {
        subscription_id: 'sub-expired',
        tenant_id: 'tenant-1',
        plan_code: 'pro',
        status: 'active',
        monthly_credits_limit: 5000,
        credits_used: 1200,
        allowed_models_json: '["workers-ai-fast","gemini-flash"]',
        current_period_end: '2026-12-14T00:00:00Z'
      },
      {
        subscription_id: 'sub-future',
        tenant_id: 'tenant-2',
        plan_code: 'starter',
        status: 'active',
        monthly_credits_limit: 1000,
        credits_used: 100,
        allowed_models_json: '["workers-ai-fast"]',
        current_period_end: '2027-01-15T00:00:00Z'
      }
    ],
    tenants: [
      {
        tenant_id: 'tenant-1',
        custom_domain: 'expired.example.com',
        domain_lease_status: 'active',
        domain_expires_at: '2026-12-10T00:00:00Z'
      }
    ]
  });

  const summary = await runExpiryCheck({ DB: db, PC_STATE: kv, GRACE_PERIOD_HOURS: '0' }, 'trace-1', nowMs);
  assert.equal(summary.ok, true);
  assert.equal(summary.verdict, 'VERIFIED_SUCCESS');
  assert.deepEqual(summary.expiredSubscriptionIds, ['sub-expired']);
  assert.deepEqual(summary.expiredDomainTenants, ['tenant-1']);

  const syncedSub = JSON.parse(await kv.get('tenant:tenant-1:subscription'));
  assert.equal(syncedSub.status, 'expired');
  assert.deepEqual(syncedSub.allowedModels, ['workers-ai-fast', 'gemini-flash']);

  const lastCheck = JSON.parse(await kv.get('cron:last_expiry_check'));
  assert.equal(lastCheck.expiredSubscriptionsCount, 1);
  assert.equal(lastCheck.expiredDomainsCount, 1);
});

test('fetch enforces auth on POST /cron/run-expiry-check and exposes GET /health', async () => {
  const env = { DB: createMockDb(), PC_STATE: createMockKv(), CRON_ADMIN_TOKEN: 'secret-token-123' };

  const healthRes = await worker.fetch(new Request('https://internal.trinity/health'), env);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.service, 'trinity-cron');

  const unauthRes = await worker.fetch(
    new Request('https://internal.trinity/cron/run-expiry-check', { method: 'POST' }),
    env
  );
  assert.equal(unauthRes.status, 401);

  const authRes = await worker.fetch(
    new Request('https://internal.trinity/cron/run-expiry-check', {
      method: 'POST',
      headers: { Authorization: 'Bearer secret-token-123' }
    }),
    env
  );
  assert.equal(authRes.status, 200);
  const body = await authRes.json();
  assert.equal(body.ok, true);
  assert.equal(body.verdict, 'VERIFIED_SUCCESS');
});
