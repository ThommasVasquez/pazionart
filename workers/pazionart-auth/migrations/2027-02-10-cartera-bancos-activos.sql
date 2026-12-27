-- Cuentas por cobrar (cartera), conciliación bancaria y activos fijos con depreciación.
CREATE TABLE IF NOT EXISTS ar_invoices (
  id TEXT PRIMARY KEY NOT NULL, customer_name TEXT NOT NULL, customer_nit TEXT NOT NULL DEFAULT '', customer_contact TEXT NOT NULL DEFAULT '',
  concept TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '', cost_center TEXT NOT NULL DEFAULT 'general', income_account TEXT NOT NULL DEFAULT '429595',
  tax TEXT NOT NULL DEFAULT 'none', issue_date TEXT NOT NULL, due_date TEXT NOT NULL, subtotal_cop INTEGER NOT NULL, tax_cop INTEGER NOT NULL DEFAULT 0,
  total_cop INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'abierta', notes TEXT NOT NULL DEFAULT '', void_reason TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ar_invoices_status ON ar_invoices (status, due_date);
CREATE TABLE IF NOT EXISTS ar_payments (
  id TEXT PRIMARY KEY NOT NULL, invoice_id TEXT NOT NULL, paid_on TEXT NOT NULL, amount_cop INTEGER NOT NULL, method TEXT NOT NULL DEFAULT 'transferencia',
  reference TEXT NOT NULL DEFAULT '', created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ar_payments_invoice ON ar_payments (invoice_id);
CREATE TABLE IF NOT EXISTS bank_statements (
  id TEXT PRIMARY KEY NOT NULL, period TEXT NOT NULL, bank_name TEXT NOT NULL DEFAULT '', opening_cop INTEGER, closing_cop INTEGER,
  file_name TEXT NOT NULL DEFAULT '', created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bank_lines (
  id TEXT PRIMARY KEY NOT NULL, statement_id TEXT NOT NULL, line_date TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', amount_cop INTEGER NOT NULL,
  entry_id TEXT, voucher_number TEXT NOT NULL DEFAULT '', adjust_account TEXT, status TEXT NOT NULL DEFAULT 'pendiente',
  matched_by_name TEXT NOT NULL DEFAULT '', matched_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_bank_lines_statement ON bank_lines (statement_id, line_date);
CREATE INDEX IF NOT EXISTS idx_bank_lines_entry ON bank_lines (entry_id);
CREATE TABLE IF NOT EXISTS fixed_assets (
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, cost_center TEXT NOT NULL DEFAULT 'general', serial TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '', responsible TEXT NOT NULL DEFAULT '', acquired_on TEXT NOT NULL, cost_cop INTEGER NOT NULL, residual_cop INTEGER NOT NULL DEFAULT 0,
  life_months INTEGER NOT NULL, dep_start TEXT NOT NULL, payable_id TEXT, opening INTEGER NOT NULL DEFAULT 0, accumulated_opening_cop INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'activo', disposed_on TEXT, disposal_reason TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fixed_assets_payable ON fixed_assets (payable_id);
