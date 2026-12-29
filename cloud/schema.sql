-- One private account per database. Never share this binding with another site.
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);

CREATE TABLE IF NOT EXISTS progress (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL,
  body TEXT NOT NULL,
  write_id TEXT
);
INSERT OR IGNORE INTO progress(id, revision, body) VALUES (1, 0, 'null');

-- A retry after a lost response must not count the same practice twice, even
-- if another device has already advanced the head. Receipts contain no scores.
CREATE TABLE IF NOT EXISTS receipts (
  write_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS acknowledge_progress AFTER UPDATE ON progress
BEGIN
  INSERT INTO receipts(write_id, revision) VALUES (NEW.write_id, NEW.revision);
END;
