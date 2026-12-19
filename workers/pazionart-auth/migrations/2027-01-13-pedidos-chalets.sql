-- Pedidos desde las tablets de los chalets (mesas virtuales 901 Susurros, 902 Aroma, 903 Bruma).
-- Van directo a cocina; se cobran al entregar.
ALTER TABLE rest_table_requests ADD COLUMN batch_no INTEGER;
ALTER TABLE rest_table_requests ADD COLUMN reservation_id TEXT;
ALTER TABLE rest_table_requests ADD COLUMN ready_notified_at TEXT;
CREATE INDEX IF NOT EXISTS idx_table_requests_ticket ON rest_table_requests (ticket_id, batch_no);
-- Ajustes del restaurante (clave/valor): chalet_enabled, chalet_open, chalet_close, chalet_require_stay.
CREATE TABLE IF NOT EXISTS rest_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);
