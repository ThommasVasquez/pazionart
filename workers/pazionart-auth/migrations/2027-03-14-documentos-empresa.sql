-- Documentos de la empresa: RUT, Cámara de Comercio, cédula de la dueña, certificaciones bancarias.
-- Solo entra quien esté en vault_access (la lista la maneja Sergio). Los archivos van cifrados en R2.
CREATE TABLE IF NOT EXISTS vault_access (
  user_id TEXT PRIMARY KEY NOT NULL, granted_by TEXT NOT NULL, granted_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS vault_docs (
  id TEXT PRIMARY KEY NOT NULL, folder TEXT NOT NULL DEFAULT 'otros', title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
  due_date TEXT, reminded_stage TEXT NOT NULL DEFAULT '', deleted_at TEXT, deleted_by_name TEXT,
  created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS vault_files (
  id TEXT PRIMARY KEY NOT NULL, doc_id TEXT NOT NULL, version INTEGER NOT NULL, r2_key TEXT NOT NULL, file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, uploaded_by TEXT NOT NULL, uploaded_by_name TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE (doc_id, version)
);
CREATE TABLE IF NOT EXISTS vault_log (
  id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, user_name TEXT NOT NULL, action TEXT NOT NULL,
  doc_id TEXT, doc_title TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vault_log_created ON vault_log (created_at);
