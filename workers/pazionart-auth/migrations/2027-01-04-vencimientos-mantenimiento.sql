-- Vencimientos legales: permisos, certificados, pólizas y renovaciones con su fecha límite.
CREATE TABLE IF NOT EXISTS compliance_items (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'empresa', -- empresa | restaurante | chalets | equipo | seguridad | seguros | otro
  authority TEXT NOT NULL DEFAULT '',       -- entidad que lo expide o ante quien se renueva
  due_date TEXT,                            -- NULL = falta poner la fecha
  recur_months INTEGER NOT NULL DEFAULT 12, -- 0 = no se repite
  remind_days INTEGER NOT NULL DEFAULT 30,
  responsible_id TEXT,
  notes TEXT NOT NULL DEFAULT '',
  file_key TEXT,
  file_name TEXT,
  reminded_stage TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_compliance_due ON compliance_items (archived, due_date);
CREATE TABLE IF NOT EXISTS compliance_renewals (
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT NOT NULL,
  previous_due TEXT,
  new_due TEXT,
  note TEXT NOT NULL DEFAULT '',
  file_key TEXT,
  file_name TEXT,
  renewed_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_compliance_renewals_item ON compliance_renewals (item_id);

-- Mantenimiento: daños y arreglos de chalets, restaurante y zonas comunes.
CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id TEXT PRIMARY KEY NOT NULL,
  location TEXT NOT NULL,                   -- susurros | aroma | bruma | restaurante | tienda | zonas | general
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'media',   -- baja | media | alta | urgente
  status TEXT NOT NULL DEFAULT 'abierto',   -- abierto | en_proceso | esperando | resuelto | descartado
  blocks_rental INTEGER NOT NULL DEFAULT 0, -- el chalet no se puede ocupar hasta arreglarlo
  assignee_id TEXT,
  reported_by TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',    -- manual | alistamiento
  source_ref TEXT,
  due_date TEXT,
  vendor TEXT NOT NULL DEFAULT '',
  cost_cop INTEGER NOT NULL DEFAULT 0,
  payable_id TEXT,
  resolution TEXT NOT NULL DEFAULT '',
  resolved_by_name TEXT NOT NULL DEFAULT '',
  resolved_at TEXT,
  photos_json TEXT NOT NULL DEFAULT '[]',
  reminded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_maintenance_source ON maintenance_tickets (source, source_ref) WHERE source_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_tickets (status, location);
