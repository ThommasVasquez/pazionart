-- Facturas electrónicas de proveedores: CUFE, XML original y eventos RADIAN del comprador.
ALTER TABLE payables ADD COLUMN cufe TEXT;
ALTER TABLE payables ADD COLUMN einvoice_key TEXT;
ALTER TABLE payables ADD COLUMN einvoice_json TEXT;
ALTER TABLE payables ADD COLUMN radian_json TEXT NOT NULL DEFAULT '[]';
CREATE UNIQUE INDEX IF NOT EXISTS idx_payables_cufe ON payables (cufe) WHERE cufe IS NOT NULL AND status != 'anulada';
ALTER TABLE payees ADD COLUMN declarante INTEGER NOT NULL DEFAULT 1;
