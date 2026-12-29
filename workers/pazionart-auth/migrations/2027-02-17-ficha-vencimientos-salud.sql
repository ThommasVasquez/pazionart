-- Ficha laboral: documentos con vencimiento (cédula, carné de manipulación, cursos, licencias) y datos de salud para emergencias.
CREATE TABLE IF NOT EXISTS employee_credentials (
  id TEXT PRIMARY KEY NOT NULL, employee_id TEXT NOT NULL, employee_name TEXT NOT NULL, user_id TEXT,
  kind TEXT NOT NULL, title TEXT NOT NULL, number TEXT NOT NULL DEFAULT '', issuer TEXT NOT NULL DEFAULT '',
  issued_on TEXT, expires_on TEXT, notes TEXT NOT NULL DEFAULT '', verified_by_name TEXT NOT NULL DEFAULT '', verified_at TEXT,
  reminded TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0,
  created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_credentials_emp ON employee_credentials (employee_id, archived);
CREATE INDEX IF NOT EXISTS idx_credentials_exp ON employee_credentials (archived, expires_on);
-- Datos sensibles (Ley 1581 de 2012, art. 6): solo con autorización expresa; los ve SG-SST y Sergio.
CREATE TABLE IF NOT EXISTS employee_health (
  employee_id TEXT PRIMARY KEY NOT NULL, blood_type TEXT NOT NULL DEFAULT '', allergies TEXT NOT NULL DEFAULT '',
  conditions TEXT NOT NULL DEFAULT '', medications TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  consent_at TEXT NOT NULL, consent_ip TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL
);
