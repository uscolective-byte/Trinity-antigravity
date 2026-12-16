CREATE TABLE hustle_offer_approvals (
  id TEXT PRIMARY KEY NOT NULL,
  owner_hash TEXT NOT NULL,
  message_hash TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  approved_at INTEGER,
  CHECK (approved_at IS NULL OR approved_at <= expires_at)
) STRICT;

CREATE INDEX hustle_offer_approval_expiry ON hustle_offer_approvals(expires_at);
