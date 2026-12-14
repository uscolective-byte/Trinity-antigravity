-- Seed Root Owner (Ring 0) tenant and unlimited enterprise subscription.
-- Safe to run multiple times (idempotent via INSERT OR IGNORE).

INSERT OR IGNORE INTO tenants (
  tenant_id,
  owner_user_id,
  company_name,
  contact_email,
  status,
  custom_domain,
  domain_lease_status
) VALUES (
  'owner-basterix',
  'owner:basterix',
  'TRINITY Sovereign Core (Basterix)',
  'owner@auru.space',
  'active',
  'auru.space',
  'active'
);

INSERT OR IGNORE INTO subscriptions (
  subscription_id,
  tenant_id,
  plan_code,
  status,
  billing_provider,
  monthly_credits_limit,
  credits_used,
  allowed_models_json,
  current_period_start,
  current_period_end
) VALUES (
  'sub-root-basterix',
  'owner-basterix',
  'enterprise',
  'active',
  'manual_owner',
  999999999,
  0,
  '["workers-ai-fast","gemini-flash-balanced","claude-sonnet-deep"]',
  '2026-01-01T00:00:00Z',
  '2099-12-31T23:59:59Z'
);
