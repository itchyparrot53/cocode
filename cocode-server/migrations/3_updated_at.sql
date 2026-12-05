-- When each document was last changed, in Unix seconds, for retention.
ALTER TABLE document ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
UPDATE document SET updated_at = CAST(strftime('%s', 'now') AS INTEGER);
