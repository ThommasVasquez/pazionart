-- Tarjeta de los links del chat (imagen, título y descripción), una por dirección.
CREATE TABLE IF NOT EXISTS link_previews (
  url TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  video INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  width INTEGER,
  height INTEGER,
  ok INTEGER NOT NULL DEFAULT 0,
  fetched_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_link_previews_fetched ON link_previews(fetched_at);
-- Quien envía puede quitar la tarjeta antes de enviar.
ALTER TABLE chat_messages ADD COLUMN no_preview INTEGER NOT NULL DEFAULT 0;
