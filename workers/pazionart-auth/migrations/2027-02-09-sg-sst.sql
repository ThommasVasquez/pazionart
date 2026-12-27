-- SG-SST (Decreto 1072 de 2015, Resolución 0312 de 2019): plan anual, matriz de peligros (GTC 45), accidentes e incidentes,
-- exámenes médicos ocupacionales, entregas de dotación y EPP, actas de comités y autoevaluación de estándares mínimos.
CREATE TABLE IF NOT EXISTS sst_activities (
  id TEXT PRIMARY KEY NOT NULL, year INTEGER NOT NULL, cycle TEXT NOT NULL DEFAULT 'hacer', title TEXT NOT NULL,
  due_date TEXT, responsible_name TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pendiente', done_on TEXT,
  notes TEXT NOT NULL DEFAULT '', created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sst_activities_year ON sst_activities (year, due_date);
CREATE TABLE IF NOT EXISTS sst_risks (
  id TEXT PRIMARY KEY NOT NULL, area TEXT NOT NULL, process TEXT NOT NULL DEFAULT '', activity TEXT NOT NULL, routine INTEGER NOT NULL DEFAULT 1,
  hazard_class TEXT NOT NULL, hazard TEXT NOT NULL, effects TEXT NOT NULL DEFAULT '', controls TEXT NOT NULL DEFAULT '',
  nd INTEGER NOT NULL DEFAULT 2, ne INTEGER NOT NULL DEFAULT 2, nc INTEGER NOT NULL DEFAULT 10, exposed INTEGER NOT NULL DEFAULT 1,
  measures TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0, updated_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sst_incidents (
  id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL, occurred_at TEXT NOT NULL, employee_id TEXT, person_name TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', description TEXT NOT NULL, injury TEXT NOT NULL DEFAULT '', body_part TEXT NOT NULL DEFAULT '',
  days_lost INTEGER NOT NULL DEFAULT 0, days_charged INTEGER NOT NULL DEFAULT 0, fatal INTEGER NOT NULL DEFAULT 0,
  arl_reported_on TEXT, furat_number TEXT NOT NULL DEFAULT '', investigated_on TEXT, causes TEXT NOT NULL DEFAULT '', actions TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'abierto', reported_by_id TEXT, reported_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sst_incidents_date ON sst_incidents (occurred_at);
CREATE TABLE IF NOT EXISTS sst_exams (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, kind TEXT NOT NULL, exam_date TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT '', result TEXT NOT NULL DEFAULT 'apto', restrictions TEXT NOT NULL DEFAULT '', next_due TEXT,
  created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sst_exams_emp ON sst_exams (employee_id, exam_date);
CREATE TABLE IF NOT EXISTS sst_deliveries (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, user_id TEXT, kind TEXT NOT NULL,
  delivered_on TEXT NOT NULL, items TEXT NOT NULL, delivered_by_name TEXT NOT NULL, ack_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sst_deliveries_emp ON sst_deliveries (employee_id, delivered_on);
CREATE TABLE IF NOT EXISTS sst_meetings (
  id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL, meeting_date TEXT NOT NULL, attendees TEXT NOT NULL DEFAULT '', minutes TEXT NOT NULL,
  commitments TEXT NOT NULL DEFAULT '', created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sst_standards (
  year INTEGER NOT NULL, key TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendiente', notes TEXT NOT NULL DEFAULT '',
  updated_by_name TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (year, key)
);
