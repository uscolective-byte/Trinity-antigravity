CREATE TABLE IF NOT EXISTS email_cursor (
  account TEXT PRIMARY KEY NOT NULL,
  history_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS email_items (
  account TEXT NOT NULL,
  message_id TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('immediate', 'today', 'daily')),
  report TEXT NOT NULL,
  draft TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (account, message_id)
);
CREATE INDEX IF NOT EXISTS email_items_by_account_and_time
  ON email_items(account, created_at DESC);
