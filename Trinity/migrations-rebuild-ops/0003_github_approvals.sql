CREATE TABLE IF NOT EXISTS rebuild_github_approvals (
  id TEXT PRIMARY KEY NOT NULL,
  scope_hash TEXT NOT NULL CHECK(length(scope_hash)=64),
  args_hash TEXT NOT NULL CHECK(length(args_hash)=64),
  kind TEXT NOT NULL CHECK(kind IN ('issue','documentation','theme')),
  args_json TEXT NOT NULL CHECK(length(args_json) BETWEEN 2 AND 16000),
  state TEXT NOT NULL CHECK(state IN ('pending','claimed','verified','unconfirmed','rejected','partial')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
  result_url TEXT CHECK(result_url IS NULL OR length(result_url)<=240),
  result_summary TEXT CHECK(result_summary IS NULL OR length(result_summary)<=160)
);
CREATE INDEX IF NOT EXISTS rebuild_github_approvals_owner ON rebuild_github_approvals(scope_hash,created_at DESC);
