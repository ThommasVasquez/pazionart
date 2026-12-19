-- Asistente: adjuntos temporales (se borran a los 3 días) y acciones que la persona confirma.
CREATE TABLE IF NOT EXISTS assistant_files (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assistant_files_created ON assistant_files (created_at);
CREATE TABLE IF NOT EXISTS assistant_actions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,            -- payable | compliance | library | maintenance
  payload_json TEXT NOT NULL,
  file_id TEXT,
  status TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | procesando | hecha | cancelada | vencida
  result_id TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
