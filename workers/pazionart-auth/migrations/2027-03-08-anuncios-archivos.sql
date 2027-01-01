-- Varios archivos por anuncio. Se corre una sola vez, antes de publicar el worker.
ALTER TABLE announcements ADD COLUMN files_json TEXT;
CREATE TABLE IF NOT EXISTS announcement_uploads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  file_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ann_uploads_created ON announcement_uploads (created_at);
