-- Evidencias del cierre de caja: fotos o documentos de compras y novedades del día.
-- Se pueden adjuntar antes o después de cerrar; reabrir la caja no las borra.
CREATE TABLE IF NOT EXISTS cash_attachments (
  id TEXT PRIMARY KEY NOT NULL,
  day TEXT NOT NULL,                 -- YYYY-MM-DD (Bogotá), mismo día de cash_closings
  file_key TEXT NOT NULL,            -- R2 (FILES): cash/<día>/<id>.<ext>
  file_name TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',     -- qué es: «Factura del hielo $12.000», «Vaso roto mesa 4»…
  uploaded_by TEXT NOT NULL,
  uploaded_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cash_attachments_day ON cash_attachments (day, created_at);
