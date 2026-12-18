-- Nómina, fases 2 y 3: parámetros legales, novedades y quincenas (con desprendibles).
CREATE TABLE IF NOT EXISTS payroll_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payroll_novelties (
  id TEXT PRIMARY KEY NOT NULL,
  employee_id TEXT NOT NULL,
  period_id TEXT NOT NULL,          -- 2026-12-Q2
  type TEXT NOT NULL,
  date_from TEXT NOT NULL,
  date_to TEXT,
  quantity REAL NOT NULL DEFAULT 0, -- horas o días según el tipo
  amount_cop INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'aprobada', -- pendiente | aprobada | rechazada
  requested_by TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payroll_novelties_period ON payroll_novelties (period_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_novelties_status ON payroll_novelties (status);
CREATE TABLE IF NOT EXISTS payroll_periods (
  id TEXT PRIMARY KEY NOT NULL,     -- 2026-12-Q2
  status TEXT NOT NULL DEFAULT 'cerrada',
  settings_json TEXT NOT NULL,
  results_json TEXT NOT NULL,
  closed_by TEXT NOT NULL,
  closed_at TEXT NOT NULL
);
