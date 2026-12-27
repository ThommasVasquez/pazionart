-- Talento humano: capacitaciones con asistencia firmada, evaluaciones de desempeño y documentos con firma electrónica
-- (Ley 527 de 1999 y Decreto 2364 de 2012: usuario autenticado, confirmación con su documento, fecha, IP y huella del contenido).
CREATE TABLE IF NOT EXISTS trainings (
  id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'capacitacion', training_date TEXT NOT NULL, hours REAL NOT NULL DEFAULT 1,
  facilitator TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '', created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS training_attendance (
  training_id TEXT NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, user_id TEXT, signed_at TEXT, signed_ip TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '', PRIMARY KEY (training_id, employee_id)
);
CREATE INDEX IF NOT EXISTS idx_training_att_user ON training_attendance (user_id, signed_at);
CREATE TABLE IF NOT EXISTS performance_reviews (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, user_id TEXT, period_label TEXT NOT NULL, reviewer_name TEXT NOT NULL,
  criteria_json TEXT NOT NULL, overall REAL NOT NULL DEFAULT 0, strengths TEXT NOT NULL DEFAULT '', improvements TEXT NOT NULL DEFAULT '', goals TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'borrador', employee_comment TEXT NOT NULL DEFAULT '', employee_signed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_emp ON performance_reviews (employee_id, created_at);
CREATE TABLE IF NOT EXISTS sign_documents (
  id TEXT PRIMARY KEY NOT NULL, batch_id TEXT, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, employee_doc TEXT NOT NULL DEFAULT '', user_id TEXT,
  kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', file_key TEXT, file_name TEXT, content_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente', signed_at TEXT, signed_ip TEXT NOT NULL DEFAULT '', signed_ua TEXT NOT NULL DEFAULT '', evidence_hash TEXT NOT NULL DEFAULT '',
  issued_number TEXT NOT NULL DEFAULT '', issued_code TEXT NOT NULL DEFAULT '', reject_reason TEXT NOT NULL DEFAULT '', due_date TEXT,
  created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sign_docs_user ON sign_documents (user_id, status);
CREATE INDEX IF NOT EXISTS idx_sign_docs_emp ON sign_documents (employee_id, created_at);
