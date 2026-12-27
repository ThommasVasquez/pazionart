-- Nómina electrónica (Res. DIAN 000013 de 2021): un documento por empleado y mes, con numeración propia,
-- CUNE devuelto por la DIAN y notas de ajuste (reemplazar o eliminar). Nunca se borra un documento.
CREATE TABLE IF NOT EXISTS payroll_e_docs (
  id TEXT PRIMARY KEY NOT NULL,
  month TEXT NOT NULL,                 -- YYYY-MM
  employee_id TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  document_number TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT '102',    -- 102 nómina individual | 103 nota de ajuste
  adjust_type TEXT NOT NULL DEFAULT '',-- reemplazar | eliminar (solo 103)
  ref_id TEXT,                         -- documento que ajusta
  prefix TEXT NOT NULL,
  consecutive INTEGER NOT NULL,
  number TEXT NOT NULL,
  earned_cop INTEGER NOT NULL DEFAULT 0,
  deducted_cop INTEGER NOT NULL DEFAULT 0,
  net_cop INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  data_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'preparado', -- preparado | transmitido | aceptado | rechazado | ajustado
  cune TEXT NOT NULL DEFAULT '',
  dian_message TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pne_number ON payroll_e_docs (prefix, consecutive);
CREATE INDEX IF NOT EXISTS idx_pne_month ON payroll_e_docs (month, employee_id);
