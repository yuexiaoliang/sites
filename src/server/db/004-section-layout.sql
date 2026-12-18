ALTER TABLE sections ADD COLUMN layout TEXT NOT NULL DEFAULT 'cards'
  CHECK (layout IN ('cards', 'articles'));
PRAGMA user_version = 4;
