-- Perfil editable por cada persona (cargo y teléfono; la foto usa users.avatar_url)
ALTER TABLE users ADD COLUMN job_title TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '';

-- Comentarios en los anuncios
CREATE TABLE IF NOT EXISTS announcement_comments (
  id TEXT PRIMARY KEY NOT NULL,
  announcement_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_ann_comments ON announcement_comments (announcement_id, created_at);
