-- Soporte de cada pago de cuentas por pagar (comprobante de transferencia, recibo…).
-- El archivo vive en R2 (FILES): payables/<cuenta>/pagos/<pago>.<ext>
ALTER TABLE payable_payments ADD COLUMN receipt_key TEXT;
ALTER TABLE payable_payments ADD COLUMN receipt_name TEXT;
