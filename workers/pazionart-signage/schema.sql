-- Pazionart Signage — esquema D1
CREATE TABLE IF NOT EXISTS media (
  key        TEXT PRIMARY KEY,               -- nombre del objeto en R2
  name       TEXT NOT NULL,                  -- nombre original del archivo
  type       TEXT NOT NULL CHECK (type IN ('image', 'video')),
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS playlists (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS playlist_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  media_key   TEXT NOT NULL REFERENCES media(key) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  duration    INTEGER NOT NULL DEFAULT 10,   -- segundos; en video 0 = duración completa
  start_time  TEXT,                          -- 'HH:MM' hora local del TV (opcional)
  end_time    TEXT,                          -- 'HH:MM' (opcional; admite cruzar medianoche)
  days        TEXT                           -- '0,1,2,3,4,5,6' (0 = domingo); NULL = todos
);
CREATE INDEX IF NOT EXISTS idx_items_playlist ON playlist_items (playlist_id, position);

CREATE TABLE IF NOT EXISTS screens (
  id          TEXT PRIMARY KEY,              -- slug, p. ej. 'salon-1'
  name        TEXT NOT NULL,
  playlist_id INTEGER REFERENCES playlists(id) ON DELETE SET NULL,
  orientation TEXT NOT NULL DEFAULT 'landscape' CHECK (orientation IN ('landscape', 'portrait')),
  fit         TEXT NOT NULL DEFAULT 'contain' CHECK (fit IN ('contain', 'cover')),
  last_seen   TEXT
);
