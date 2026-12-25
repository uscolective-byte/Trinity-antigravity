-- OFFLINE REVIEW CANDIDATE. Not in active migrations directory.
-- Additive profile storage; legacy identity and auth tables unaffected.
CREATE TABLE IF NOT EXISTS tenant_profiles_v1 (
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user','admin','owner')),
  status TEXT NOT NULL CHECK(status IN ('active','blocked','revoked')),
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 60),
  locale TEXT NOT NULL CHECK(locale IN ('sk','en')),
  version INTEGER NOT NULL DEFAULT 0 CHECK(version >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,user_id)
);
CREATE TABLE IF NOT EXISTS tenant_profile_identities_v1 (
  issuer TEXT NOT NULL,
  subject_key TEXT NOT NULL CHECK(length(subject_key)=64 AND subject_key NOT GLOB '*[^0-9a-f]*'),
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','revoked')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (issuer,subject_key),
  FOREIGN KEY(tenant_id,user_id) REFERENCES tenant_profiles_v1(tenant_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_tenant_profile_identity_scope_v1
  ON tenant_profile_identities_v1(tenant_id,user_id,status);
