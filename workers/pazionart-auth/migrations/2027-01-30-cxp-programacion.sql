-- Cuentas por pagar al formato de «Programación de pago» (Excel de contabilidad):
-- directorio de proveedores, NIT, empresa, clasificación, IVA y retenciones, y pagos fijos semanales.
CREATE TABLE IF NOT EXISTS payees (
  id TEXT PRIMARY KEY NOT NULL,
  nit TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  products TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  retention INTEGER NOT NULL DEFAULT 0,
  contact_name TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  billing_name TEXT NOT NULL DEFAULT '',
  billing_phone TEXT NOT NULL DEFAULT '',
  billing_email TEXT NOT NULL DEFAULT '',
  delivery_days TEXT NOT NULL DEFAULT '',
  payment_terms TEXT NOT NULL DEFAULT '',
  bank_account TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payees_name ON payees (name);
ALTER TABLE payables ADD COLUMN payee_id TEXT;
ALTER TABLE payables ADD COLUMN nit TEXT NOT NULL DEFAULT '';
ALTER TABLE payables ADD COLUMN company TEXT NOT NULL DEFAULT '';
ALTER TABLE payables ADD COLUMN classification TEXT NOT NULL DEFAULT '';
ALTER TABLE payables ADD COLUMN applies_retention INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payables ADD COLUMN subtotal_cop INTEGER;
ALTER TABLE payables ADD COLUMN iva_cop INTEGER;
ALTER TABLE payables ADD COLUMN retention_cop INTEGER;
ALTER TABLE payables ADD COLUMN bank_account TEXT NOT NULL DEFAULT '';
ALTER TABLE payables ADD COLUMN payment_ref TEXT NOT NULL DEFAULT '';
ALTER TABLE utility_services ADD COLUMN payee_id TEXT;
ALTER TABLE utility_services ADD COLUMN company TEXT NOT NULL DEFAULT '';
ALTER TABLE utility_services ADD COLUMN classification TEXT NOT NULL DEFAULT '';
ALTER TABLE utility_services ADD COLUMN frequency TEXT NOT NULL DEFAULT 'mensual';
ALTER TABLE utility_services ADD COLUMN weekday INTEGER;
ALTER TABLE utility_services ADD COLUMN starts_on TEXT;
