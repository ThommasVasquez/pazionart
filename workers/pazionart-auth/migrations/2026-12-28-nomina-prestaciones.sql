-- Nómina, fase 4: registro de pagos de prestaciones (prima, cesantías, intereses, dotación).
CREATE TABLE IF NOT EXISTS payroll_benefit_payments (
  id TEXT PRIMARY KEY NOT NULL,
  employee_id TEXT NOT NULL,
  kind TEXT NOT NULL,            -- prima | cesantias | intereses | dotacion
  period_label TEXT NOT NULL,    -- 2026-H2 | 2026 | 2026-12
  amount_cop INTEGER NOT NULL DEFAULT 0,
  paid_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (employee_id, kind, period_label)
);
