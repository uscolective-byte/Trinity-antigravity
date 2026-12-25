-- Additive, isolated opt-in transcript store. Apply only after backup, owner
-- approval, schema review, and verified binding to the existing portal ledger.
CREATE TABLE IF NOT EXISTS rebuild_conversations (
  scope_hash TEXT NOT NULL CHECK(length(scope_hash)=64),
  id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
  next_seq INTEGER NOT NULL DEFAULT 1 CHECK(next_seq BETWEEN 1 AND 201),
  PRIMARY KEY(scope_hash,id)
);
CREATE INDEX IF NOT EXISTS rebuild_conversations_scope_expiry
  ON rebuild_conversations(scope_hash,expires_at,created_at);
CREATE TABLE IF NOT EXISTS rebuild_conversation_turns (
  scope_hash TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  seq INTEGER NOT NULL CHECK(seq BETWEEN 1 AND 200),
  user_text TEXT NOT NULL CHECK(length(user_text) BETWEEN 1 AND 4000),
  assistant_text TEXT NOT NULL CHECK(length(assistant_text) BETWEEN 1 AND 8000),
  recorded_at INTEGER NOT NULL,
  digest TEXT NOT NULL CHECK(length(digest)=64),
  PRIMARY KEY(scope_hash,conversation_id,seq),
  FOREIGN KEY(scope_hash,conversation_id) REFERENCES rebuild_conversations(scope_hash,id) ON DELETE CASCADE
);

-- Candidate-only receipt store: no login, subject hash, content or counts.
-- These rows are minimized audit evidence, not proof of global GDPR deletion.
CREATE TABLE IF NOT EXISTS rebuild_durable_erasure_receipts (
  id TEXT PRIMARY KEY NOT NULL,
  recorded_at INTEGER NOT NULL,
  category TEXT NOT NULL CHECK(category='durable-text')
);
