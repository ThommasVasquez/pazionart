-- Cuentas por pagar: facturas de proveedores, servicios públicos y otros gastos.
CREATE TABLE IF NOT EXISTS utility_services (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,            -- energia | agua | gas | internet | telefonia | tv | aseo | administracion | otro
  location TEXT NOT NULL,        -- restaurante | susurros | aroma | bruma | tienda | general
  provider TEXT NOT NULL DEFAULT '',
  account_number TEXT NOT NULL DEFAULT '',
  due_day INTEGER NOT NULL DEFAULT 15,
  estimated_cop INTEGER NOT NULL DEFAULT 0,
  autopay INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payables (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,            -- proveedor | servicio | otro
  area TEXT NOT NULL,            -- restaurante | chalets | tienda | general
  location TEXT NOT NULL DEFAULT '',
  payee_name TEXT NOT NULL,
  supplier_id TEXT,
  service_id TEXT,
  concept TEXT NOT NULL DEFAULT '',
  invoice_ref TEXT NOT NULL DEFAULT '',
  issue_date TEXT,
  due_date TEXT NOT NULL,
  amount_cop INTEGER NOT NULL,
  estimated INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | pagada | anulada
  source TEXT NOT NULL DEFAULT 'manual',    -- manual | compra | servicio
  source_ref TEXT,
  file_key TEXT,
  file_name TEXT,
  reminded_stage TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payables_source ON payables (source, source_ref) WHERE source_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payables_due ON payables (status, due_date);
CREATE TABLE IF NOT EXISTS payable_payments (
  id TEXT PRIMARY KEY NOT NULL,
  payable_id TEXT NOT NULL,
  amount_cop INTEGER NOT NULL,
  paid_at TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'transferencia',
  reference TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payable_payments_payable ON payable_payments (payable_id);
