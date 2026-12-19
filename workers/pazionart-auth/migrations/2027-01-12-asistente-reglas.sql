-- Reglas que Dirección le enseña al asistente (ej. qué proveedor va con qué sede). Se incluyen en cada consulta.
CREATE TABLE IF NOT EXISTS assistant_notes (
  id TEXT PRIMARY KEY NOT NULL,
  text TEXT NOT NULL,
  created_by TEXT,
  created_by_name TEXT,
  created_at TEXT NOT NULL
);
