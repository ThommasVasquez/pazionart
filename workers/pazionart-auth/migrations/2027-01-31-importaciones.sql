-- Archivos de los que se importan datos (Excel, CSV, PDF o foto): se guarda la copia original
-- en R2 (imports/<módulo>/<id>.<ext>) y el historial de qué se sacó de cada uno y quién lo confirmó.
CREATE TABLE IF NOT EXISTS file_imports (
  id TEXT PRIMARY KEY NOT NULL,
  module TEXT NOT NULL,                 -- payables (luego otros módulos)
  file_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'revisar', -- revisar | importado | descartado | error
  extracted_json TEXT NOT NULL DEFAULT '{}',
  rows_found INTEGER NOT NULL DEFAULT 0,
  rows_created INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_by TEXT,
  confirmed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_file_imports_module ON file_imports (module, created_at);
ALTER TABLE payables ADD COLUMN import_id TEXT;
CREATE INDEX IF NOT EXISTS idx_payables_import ON payables (import_id);
