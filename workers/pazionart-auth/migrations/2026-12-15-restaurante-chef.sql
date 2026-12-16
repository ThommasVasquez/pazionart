-- Restaurante: módulos de chef (Sanidad BPM, pedidos a proveedor, toma física).
-- Aplicar una sola vez:
--   npx wrangler d1 execute pazionart-accounts --remote --file migrations/2026-12-15-restaurante-chef.sql

-- Catálogos BPM: equipos de frío/caliente, tareas de limpieza y manipuladores.
CREATE TABLE IF NOT EXISTS rest_bpm_items (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,            -- equipo | limpieza | manipulador
  name TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rest_bpm_items_kind ON rest_bpm_items (kind, active);

-- Registros BPM (evidencia para la visita de la Secretaría de Salud).
CREATE TABLE IF NOT EXISTS rest_bpm_logs (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,            -- temperatura | recepcion | limpieza | lote | plagas
  item_id TEXT,
  item_name TEXT NOT NULL DEFAULT '',
  log_date TEXT NOT NULL,        -- YYYY-MM-DD (Bogotá)
  data_json TEXT NOT NULL DEFAULT '{}',
  alert INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rest_bpm_logs_kind_date ON rest_bpm_logs (kind, log_date);
CREATE INDEX IF NOT EXISTS idx_rest_bpm_logs_status ON rest_bpm_logs (kind, status);

-- Pedidos a proveedor (enviados por WhatsApp y luego recibidos como mercado).
CREATE TABLE IF NOT EXISTS rest_orders (
  id TEXT PRIMARY KEY NOT NULL,
  supplier_id TEXT,
  supplier_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'enviado',   -- enviado | recibido | cancelado
  items_json TEXT NOT NULL DEFAULT '[]',
  est_total_cop INTEGER NOT NULL DEFAULT 0,
  expected_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  purchase_id TEXT,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  received_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rest_orders_created ON rest_orders (created_at);

-- Tomas físicas de inventario (el equipo cuenta, Sandra/Sergio aprueban).
CREATE TABLE IF NOT EXISTS rest_counts (
  id TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | aplicado | descartado
  scope_label TEXT NOT NULL DEFAULT 'Todo el inventario',
  items_json TEXT NOT NULL DEFAULT '[]',
  diff_value_cop INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  reviewed_by_name TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rest_counts_created ON rest_counts (created_at);
