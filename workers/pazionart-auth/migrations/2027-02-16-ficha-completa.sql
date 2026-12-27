-- Solicitudes desde la ficha, plan de carrera y reconocimientos.
CREATE TABLE IF NOT EXISTS employee_requests (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, user_id TEXT,
  kind TEXT NOT NULL, data_json TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'pendiente',
  response TEXT NOT NULL DEFAULT '', decided_by_name TEXT NOT NULL DEFAULT '', decided_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_requests_emp ON employee_requests (employee_id, created_at);
CREATE INDEX IF NOT EXISTS idx_requests_status ON employee_requests (status, created_at);
CREATE TABLE IF NOT EXISTS career_goals (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, review_id TEXT,
  title TEXT NOT NULL, due_date TEXT, status TEXT NOT NULL DEFAULT 'en_curso', progress INTEGER NOT NULL DEFAULT 0,
  employee_note TEXT NOT NULL DEFAULT '', created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_emp ON career_goals (employee_id, status);
CREATE TABLE IF NOT EXISTS career_plans (
  employee_id TEXT PRIMARY KEY NOT NULL, target_role TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  updated_by_name TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recognitions (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, user_id TEXT,
  from_user_id TEXT, from_name TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'equipo', value TEXT NOT NULL,
  message TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recognitions_emp ON recognitions (employee_id, created_at);
