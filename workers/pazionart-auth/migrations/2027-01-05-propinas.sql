-- Reparto de propinas por quincena (Ley 1935 de 2018: la propina es de los trabajadores y no es salario).
CREATE TABLE IF NOT EXISTS tip_distributions (
  id TEXT PRIMARY KEY NOT NULL,
  period_id TEXT NOT NULL UNIQUE,       -- 2026-12-Q2
  method TEXT NOT NULL,                 -- horas | iguales
  tips_cop INTEGER NOT NULL DEFAULT 0,  -- propinas registradas en las cuentas cerradas
  extra_cop INTEGER NOT NULL DEFAULT 0, -- propinas en efectivo que no pasaron por la cuenta
  total_cop INTEGER NOT NULL DEFAULT 0,
  payout TEXT NOT NULL DEFAULT 'nomina', -- nomina | aparte
  lines_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
