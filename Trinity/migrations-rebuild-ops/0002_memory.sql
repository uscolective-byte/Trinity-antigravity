CREATE TABLE IF NOT EXISTS rebuild_memory (
  scope_hash TEXT PRIMARY KEY NOT NULL,
  note TEXT NOT NULL CHECK(length(note) BETWEEN 1 AND 800),
  revision TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rebuild_memory_audit (
  revision TEXT PRIMARY KEY NOT NULL,
  scope_hash TEXT NOT NULL,
  operation TEXT NOT NULL CHECK(operation IN ('save', 'forget')),
  recorded_at INTEGER NOT NULL
);
