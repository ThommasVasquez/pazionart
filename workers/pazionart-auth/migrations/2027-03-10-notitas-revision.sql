-- Notitas y dibujos sobre las fotos y videos del calendario. Antes de publicar el worker.
CREATE TABLE IF NOT EXISTS content_notes (
  id TEXT PRIMARY KEY NOT NULL,
  piece_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  x REAL NOT NULL,                -- de 0 a 1, sobre la foto o el video
  y REAL NOT NULL,
  t REAL,                         -- segundo del video; NULL en fotos
  text TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'amarillo',
  strokes_json TEXT NOT NULL DEFAULT '[]',
  done INTEGER NOT NULL DEFAULT 0,
  done_by TEXT NOT NULL DEFAULT '',
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_content_notes_piece ON content_notes (piece_id);
