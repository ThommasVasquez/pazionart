-- Prevención de la ESCNNA (explotación y abuso sexual de niñas, niños y adolescentes).
-- Ley 679 de 2001, Ley 1336 de 2009 y Resolución 3840 de 2009: los prestadores de servicios
-- turísticos adoptan y publican un código de conducta, comprometen y capacitan al personal,
-- y reportan cualquier caso a las autoridades. Todo queda como evidencia para auditorías (MinComercio).
CREATE TABLE IF NOT EXISTS escnna_code (
  id TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, content TEXT NOT NULL,
  adopted_on TEXT NOT NULL, adopted_by_name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS escnna_acks (
  id TEXT PRIMARY KEY NOT NULL, code_id TEXT NOT NULL, code_version INTEGER NOT NULL,
  employee_id TEXT, user_id TEXT NOT NULL, person_name TEXT NOT NULL, doc_number TEXT NOT NULL DEFAULT '',
  ack_at TEXT NOT NULL, UNIQUE (code_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_escnna_acks_code ON escnna_acks (code_id);
CREATE TABLE IF NOT EXISTS escnna_trainings (
  id TEXT PRIMARY KEY NOT NULL, topic TEXT NOT NULL, training_date TEXT NOT NULL,
  facilitator TEXT NOT NULL DEFAULT '', attendees TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_escnna_trainings_date ON escnna_trainings (training_date);
CREATE TABLE IF NOT EXISTS escnna_cases (
  id TEXT PRIMARY KEY NOT NULL, occurred_at TEXT NOT NULL, place TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL, authority TEXT NOT NULL DEFAULT '', authority_ref TEXT NOT NULL DEFAULT '',
  reported_on TEXT, actions TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'abierto',
  reported_by_id TEXT, reported_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_escnna_cases_date ON escnna_cases (occurred_at);
