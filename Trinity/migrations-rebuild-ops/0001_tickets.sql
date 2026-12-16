CREATE TABLE IF NOT EXISTS rebuild_ops_tickets (
  id TEXT PRIMARY KEY NOT NULL,
  scope_hash TEXT NOT NULL CHECK (length(scope_hash) = 64),
  args_hash TEXT NOT NULL CHECK (length(args_hash) = 64),
  operation TEXT NOT NULL CHECK (operation = 'review-note'),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  CHECK ((status = 'pending' AND decided_at IS NULL)
    OR (status IN ('approved', 'rejected') AND decided_at IS NOT NULL AND decided_at >= created_at))
);
CREATE INDEX IF NOT EXISTS rebuild_ops_tickets_scope_recent
  ON rebuild_ops_tickets (scope_hash, created_at DESC, id DESC);
