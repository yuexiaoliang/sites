ALTER TABLE links ADD COLUMN private INTEGER NOT NULL DEFAULT 0
  CHECK (private IN (0, 1) AND (private = 0 OR shared = 0));
PRAGMA user_version = 3;
