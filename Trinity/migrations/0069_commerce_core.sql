PRAGMA foreign_keys = ON;

-- 1. Client accounts / tenants
CREATE TABLE IF NOT EXISTS tenants (
  tenant_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  custom_domain TEXT UNIQUE,
  domain_lease_status TEXT NOT NULL DEFAULT 'none' CHECK (domain_lease_status IN ('none', 'pending', 'active', 'expired')),
  domain_expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants (status);
CREATE INDEX IF NOT EXISTS idx_tenants_owner ON tenants (owner_user_id);

-- 2. Subscriptions and credit quotas
CREATE TABLE IF NOT EXISTS subscriptions (
  subscription_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL CHECK (plan_code IN ('starter', 'pro', 'enterprise', 'custom')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('trialing', 'active', 'past_due', 'canceled', 'expired')),
  billing_provider TEXT NOT NULL CHECK (billing_provider IN ('paypal', 'revolut', 'stripe', 'manual_owner')),
  external_subscription_id TEXT,
  monthly_credits_limit INTEGER NOT NULL DEFAULT 1000 CHECK (monthly_credits_limit >= 0),
  credits_used INTEGER NOT NULL DEFAULT 0 CHECK (credits_used >= 0),
  allowed_models_json TEXT NOT NULL DEFAULT '["workers-ai-fast"]',
  current_period_start TEXT NOT NULL,
  current_period_end TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant ON subscriptions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions (status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_period_end ON subscriptions (current_period_end);

-- 3. Payment events and webhooks (idempotency & payment audit)
CREATE TABLE IF NOT EXISTS payment_events (
  event_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('paypal', 'revolut', 'stripe', 'manual_owner')),
  external_event_id TEXT NOT NULL,
  tenant_id TEXT REFERENCES tenants(tenant_id) ON DELETE SET NULL,
  subscription_id TEXT REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'EUR',
  signature_valid INTEGER NOT NULL DEFAULT 0 CHECK (signature_valid IN (0, 1)),
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received', 'applied', 'ignored', 'failed')),
  error_message TEXT,
  raw_payload_json TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  processed_at TEXT,
  UNIQUE (provider, external_event_id)
);

CREATE INDEX IF NOT EXISTS idx_payment_events_tenant ON payment_events (tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_status ON payment_events (processing_status);

-- 4. Usage & margin ledger (every request, model, tokens, credits, estimated cost)
CREATE TABLE IF NOT EXISTS usage_ledger (
  usage_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  subscription_id TEXT REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,
  trace_id TEXT NOT NULL,
  caller_id TEXT NOT NULL,
  product_type TEXT NOT NULL CHECK (product_type IN ('ai_assistant', 'domain_lease', 'automation_step')),
  model_used TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens INTEGER NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  credits_charged INTEGER NOT NULL DEFAULT 0 CHECK (credits_charged >= 0),
  estimated_cost_micro_eur INTEGER NOT NULL DEFAULT 0 CHECK (estimated_cost_micro_eur >= 0),
  status TEXT NOT NULL DEFAULT 'succeeded' CHECK (status IN ('succeeded', 'blocked_quota', 'failed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_usage_ledger_tenant_created ON usage_ledger (tenant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_usage_ledger_trace ON usage_ledger (trace_id);
CREATE INDEX IF NOT EXISTS idx_usage_ledger_product ON usage_ledger (product_type);
