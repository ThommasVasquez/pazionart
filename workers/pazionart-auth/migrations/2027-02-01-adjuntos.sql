-- Adjuntos de cualquier módulo (ficha laboral, novedades, proveedores, mantenimiento, compras, vencimientos).
-- El archivo vive en R2: attachments/<tipo>/<registro>/<id>.<ext>. Borrar solo lo oculta: el archivo
-- y quién lo borró quedan en el historial.
CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,            -- employee | novelty | payee | maintenance | purchase | compliance
  entity_id TEXT NOT NULL,
  file_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deleted_by TEXT,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments (kind, entity_id);
