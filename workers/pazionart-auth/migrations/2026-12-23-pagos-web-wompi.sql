-- Pagos de reservas desde la página web (Wompi). El monto lo fija el servidor y
-- el pago se confirma con el evento firmado de Wompi (URL de eventos).
CREATE TABLE IF NOT EXISTS web_payments (
  reference TEXT PRIMARY KEY NOT NULL,
  product TEXT NOT NULL,              -- susurros | aroma | bruma | restaurante
  product_label TEXT NOT NULL,
  mode TEXT NOT NULL,                 -- deposit | full
  amount_cop INTEGER NOT NULL,
  guest_name TEXT NOT NULL,
  guest_email TEXT NOT NULL DEFAULT '',
  guest_phone TEXT NOT NULL DEFAULT '',
  guests_label TEXT NOT NULL DEFAULT '',
  dates_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente',  -- pendiente | aprobado | rechazado | monto_invalido
  wompi_transaction_id TEXT,
  reservation_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_web_payments_created ON web_payments (created_at);
