ALTER TABLE links ADD COLUMN shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0, 1));
PRAGMA user_version = 2;
