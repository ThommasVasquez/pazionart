-- Documento soporte en adquisiciones a no obligados a facturar (Res. DIAN 000167 de 2021) y sus notas de ajuste.
ALTER TABLE payees ADD COLUMN invoicing TEXT NOT NULL DEFAULT '';
ALTER TABLE payees ADD COLUMN id_type TEXT NOT NULL DEFAULT '';
ALTER TABLE payees ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE payees ADD COLUMN city TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS payables_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS support_documents (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL DEFAULT 'ds',
  prefix TEXT NOT NULL DEFAULT '',
  consecutive INTEGER NOT NULL,
  number TEXT NOT NULL,
  ref_id TEXT,
  payable_id TEXT,
  payee_id TEXT,
  issue_date TEXT NOT NULL,
  operation_date TEXT,
  seller_name TEXT NOT NULL,
  seller_id_type TEXT NOT NULL DEFAULT '',
  seller_id TEXT NOT NULL DEFAULT '',
  seller_address TEXT NOT NULL DEFAULT '',
  seller_city TEXT NOT NULL DEFAULT '',
  seller_email TEXT NOT NULL DEFAULT '',
  buyer_name TEXT NOT NULL,
  buyer_nit TEXT NOT NULL,
  buyer_address TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  subtotal_cop INTEGER NOT NULL DEFAULT 0,
  iva_cop INTEGER NOT NULL DEFAULT 0,
  retention_cop INTEGER NOT NULL DEFAULT 0,
  total_cop INTEGER NOT NULL DEFAULT 0,
  resolution TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'emitido',
  adjust_type TEXT,
  reason TEXT NOT NULL DEFAULT '',
  dian_status TEXT NOT NULL DEFAULT 'sin_transmitir',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_support_docs_number ON support_documents (kind, prefix, consecutive);
CREATE INDEX IF NOT EXISTS idx_support_docs_payable ON support_documents (payable_id);
