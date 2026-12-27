-- Registro de documentos emitidos (certificados, liquidaciones, desprendibles, documento soporte):
-- número consecutivo por tipo y año, y código de verificación para la consulta pública con QR.
CREATE TABLE IF NOT EXISTS issued_documents (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  year TEXT NOT NULL,
  consecutive INTEGER NOT NULL,
  number TEXT NOT NULL,
  code TEXT NOT NULL,
  ref_key TEXT NOT NULL,
  title TEXT NOT NULL,
  holder_name TEXT NOT NULL DEFAULT '',
  summary_json TEXT NOT NULL DEFAULT '[]',
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'vigente',
  replaced_by TEXT,
  issued_by TEXT NOT NULL,
  issued_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_issued_docs_code ON issued_documents (code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_issued_docs_number ON issued_documents (kind, year, consecutive);
CREATE INDEX IF NOT EXISTS idx_issued_docs_ref ON issued_documents (ref_key, status);
