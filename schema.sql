-- OpenDo's own table in its accounts database. Apply @dawn-studio/auth's schema.sql first (users, sessions, …).
-- The key is the deed itself, so merging the same device record twice adds nothing.
-- No name is stored: the personal part of a deed stays on the visitor's device.
-- Soft delete only: a removed deed keeps its row with deleted_at set (R3). Existing databases:
--   ALTER TABLE deeds ADD COLUMN deleted_at TEXT;
CREATE TABLE IF NOT EXISTS deeds (
  user_id TEXT NOT NULL REFERENCES users(id),
  day TEXT NOT NULL,
  id TEXT NOT NULL,
  deleted_at TEXT,
  PRIMARY KEY (user_id, day, id)
) WITHOUT ROWID;
-- Existing databases: ALTER TABLE deeds ADD COLUMN deleted_at TEXT; (soft delete, R3)
