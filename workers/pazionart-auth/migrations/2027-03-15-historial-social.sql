-- Historial de las piezas del calendario. Antes de publicar el worker. No se borra con la pieza.
CREATE TABLE IF NOT EXISTS content_history (
  id TEXT PRIMARY KEY NOT NULL,
  piece_id TEXT NOT NULL,
  piece_title TEXT NOT NULL,
  kind TEXT NOT NULL,                       -- ver TIPOS en social-historial.js
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  target_name TEXT NOT NULL DEFAULT '',     -- a quién se le pidió el cambio
  detail TEXT NOT NULL DEFAULT '',
  changes_json TEXT NOT NULL DEFAULT '[]',  -- antes y después de cada campo
  snapshot_json TEXT,                       -- cómo quedó la pieza al aprobarla o eliminarla
  asset_id TEXT,
  recovered INTEGER NOT NULL DEFAULT 0,     -- 1 = rescatado de lo que había antes del historial
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_content_history_piece ON content_history (piece_id, created_at);
CREATE INDEX IF NOT EXISTS idx_content_history_created ON content_history (created_at);
-- Lo que se puede rescatar: quién creó cada pieza y las notitas que siguen puestas.
INSERT OR IGNORE INTO content_history (id, piece_id, piece_title, kind, actor_id, actor_name, recovered, created_at)
  SELECT 'chr_' || c.id, c.id, c.title, 'creo', c.created_by, COALESCE(u.name, ''), 1, c.created_at FROM content_calendar c LEFT JOIN users u ON u.id = c.created_by;
INSERT OR IGNORE INTO content_history (id, piece_id, piece_title, kind, actor_id, actor_name, detail, changes_json, asset_id, recovered, created_at)
  SELECT 'chr_' || n.id, c.id, c.title, 'pidio', n.author_id, n.author_name, n.text, CASE WHEN n.done = 1 THEN json_array(json_object('campo', 'corregida', 'despues', n.done_by)) ELSE '[]' END, n.asset_id, 1, n.created_at
  FROM content_notes n JOIN content_calendar c ON c.id = n.piece_id;
