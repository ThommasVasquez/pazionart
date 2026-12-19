-- Carta QR: un código por mesa y las solicitudes que llegan desde el celular del cliente.
CREATE TABLE IF NOT EXISTS rest_table_qr (
  table_no INTEGER PRIMARY KEY NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rest_table_requests (
  id TEXT PRIMARY KEY NOT NULL,
  table_no INTEGER NOT NULL,
  kind TEXT NOT NULL,                   -- pedido | mesero | cuenta
  items_json TEXT NOT NULL DEFAULT '[]', -- [{recipeId, name, qty, notes, unitPrice}]
  guest_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | aceptado | rechazado | atendido
  reason TEXT NOT NULL DEFAULT '',
  handled_by_name TEXT NOT NULL DEFAULT '',
  ticket_id TEXT,
  created_at TEXT NOT NULL,
  handled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_table_requests_status ON rest_table_requests (status, created_at);
