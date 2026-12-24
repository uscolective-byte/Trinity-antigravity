CREATE TABLE IF NOT EXISTS rebuild_account_profiles (
  scope_hash TEXT PRIMARY KEY NOT NULL CHECK(length(scope_hash)=64),
  nickname TEXT NOT NULL CHECK(length(nickname) BETWEEN 1 AND 48),
  focus TEXT NOT NULL CHECK(focus IN ('all','building','research','business')),
  revision TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
