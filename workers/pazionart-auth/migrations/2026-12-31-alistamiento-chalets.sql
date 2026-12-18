-- Alistamiento de chalets: una tarea de limpieza por cada salida de huésped.
CREATE TABLE IF NOT EXISTS chalet_turnovers (
  id TEXT PRIMARY KEY NOT NULL,
  reservation_id TEXT NOT NULL UNIQUE,
  chalet TEXT NOT NULL,              -- nombre del chalet (space_name)
  checkout_date TEXT NOT NULL,
  guest_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | en_proceso | listo
  checklist_json TEXT NOT NULL DEFAULT '{}',
  assignee_id TEXT,
  notes TEXT NOT NULL DEFAULT '',
  issues TEXT NOT NULL DEFAULT '',   -- daños o faltantes encontrados
  photos_json TEXT NOT NULL DEFAULT '[]',
  completed_by_name TEXT NOT NULL DEFAULT '',
  completed_at TEXT,
  reminded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_turnovers_date ON chalet_turnovers (checkout_date);
