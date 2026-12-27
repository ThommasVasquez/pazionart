-- Capacitaciones: vigencia y renovación, obligatorias por cargo o área, evaluación con banco de preguntas,
-- intentos y tiempo, encuesta de satisfacción, certificado verificable e historial de cada vez que se completa.
ALTER TABLE trainings ADD COLUMN validity_months INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trainings ADD COLUMN due_days INTEGER NOT NULL DEFAULT 30;
ALTER TABLE trainings ADD COLUMN required_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE trainings ADD COLUMN quiz_size INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trainings ADD COLUMN shuffle INTEGER NOT NULL DEFAULT 1;
ALTER TABLE trainings ADD COLUMN max_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trainings ADD COLUMN time_limit_min INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trainings ADD COLUMN survey INTEGER NOT NULL DEFAULT 1;
ALTER TABLE trainings ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE training_attendance ADD COLUMN due_date TEXT;
ALTER TABLE training_attendance ADD COLUMN assigned_at TEXT;
ALTER TABLE training_attendance ADD COLUMN quiz_session_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE training_attendance ADD COLUMN rating INTEGER;
ALTER TABLE training_attendance ADD COLUMN feedback TEXT NOT NULL DEFAULT '';
ALTER TABLE training_attendance ADD COLUMN reminded TEXT NOT NULL DEFAULT '';
ALTER TABLE training_attendance ADD COLUMN cert_number TEXT NOT NULL DEFAULT '';
ALTER TABLE training_attendance ADD COLUMN cert_code TEXT NOT NULL DEFAULT '';
ALTER TABLE training_attendance ADD COLUMN expires_on TEXT;
UPDATE training_attendance SET due_date = (SELECT due_date FROM trainings t WHERE t.id = training_attendance.training_id) WHERE due_date IS NULL;
CREATE TABLE IF NOT EXISTS training_completions (
  id TEXT PRIMARY KEY NOT NULL, training_id TEXT NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, completed_at TEXT NOT NULL,
  score INTEGER, hours REAL NOT NULL DEFAULT 0, expires_on TEXT, cert_number TEXT NOT NULL DEFAULT '', cert_code TEXT NOT NULL DEFAULT '', rating INTEGER, feedback TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_training_completions_emp ON training_completions (employee_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_training_completions_tr ON training_completions (training_id, completed_at);
