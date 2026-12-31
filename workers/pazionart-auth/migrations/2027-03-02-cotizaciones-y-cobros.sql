-- Cotizaciones que el cliente aprueba en un link, link de pago de cada cuenta por cobrar y pagos en línea de esas cuentas.
CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY NOT NULL, consecutive INTEGER NOT NULL UNIQUE, number TEXT NOT NULL, token TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL, customer_nit TEXT NOT NULL DEFAULT '', customer_phone TEXT NOT NULL DEFAULT '', customer_email TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', items_json TEXT NOT NULL DEFAULT '[]',
  discount_cop INTEGER NOT NULL DEFAULT 0, tax TEXT NOT NULL DEFAULT 'none', subtotal_cop INTEGER NOT NULL, tax_cop INTEGER NOT NULL DEFAULT 0, total_cop INTEGER NOT NULL,
  deposit_pct INTEGER NOT NULL DEFAULT 0, income_account TEXT NOT NULL DEFAULT '414010', cost_center TEXT NOT NULL DEFAULT 'general',
  event_date TEXT, valid_until TEXT NOT NULL, pay_days INTEGER NOT NULL DEFAULT 8,
  status TEXT NOT NULL DEFAULT 'enviada', -- enviada | aprobada | rechazada | anulada
  rev INTEGER NOT NULL DEFAULT 1, viewed_at TEXT, decided_at TEXT, decided_by TEXT NOT NULL DEFAULT '', decision_note TEXT NOT NULL DEFAULT '',
  invoice_id TEXT, expiry_notified INTEGER NOT NULL DEFAULT 0,
  created_by TEXT, created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes (status, valid_until);
ALTER TABLE ar_invoices ADD COLUMN token TEXT;
ALTER TABLE ar_invoices ADD COLUMN quote_id TEXT;
ALTER TABLE ar_invoices ADD COLUMN deposit_cop INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ar_invoices ADD COLUMN reminded_stage TEXT NOT NULL DEFAULT '';
UPDATE ar_invoices SET token = lower(hex(randomblob(20))) WHERE token IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_ar_invoices_token ON ar_invoices (token);
CREATE TABLE IF NOT EXISTS ar_checkouts (
  reference TEXT PRIMARY KEY NOT NULL, invoice_id TEXT NOT NULL, amount_cop INTEGER NOT NULL, payer_name TEXT NOT NULL DEFAULT '', payer_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente', wompi_transaction_id TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ar_checkouts_invoice ON ar_checkouts (invoice_id);
