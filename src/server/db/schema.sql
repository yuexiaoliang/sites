CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK(id = 1), version INTEGER NOT NULL, password_hash TEXT
) STRICT;
INSERT INTO settings (id, version) VALUES (1, 1);
CREATE TABLE sections (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, private INTEGER NOT NULL DEFAULT 1 CHECK(private IN (0,1)), pos INTEGER NOT NULL
) STRICT;
CREATE TABLE links (
  id TEXT PRIMARY KEY, section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  name TEXT NOT NULL, url TEXT NOT NULL, description TEXT NOT NULL, pos INTEGER NOT NULL
) STRICT;
CREATE INDEX links_by_section ON links(section_id, pos);
CREATE TABLE engines (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, pos INTEGER NOT NULL
) STRICT;
CREATE TABLE sessions (digest TEXT PRIMARY KEY, expires_at INTEGER NOT NULL) STRICT;
PRAGMA user_version = 1;
