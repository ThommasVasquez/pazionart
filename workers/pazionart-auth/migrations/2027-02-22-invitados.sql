-- Accesos de invitado: enlaces que abren la intranet con datos de muestra (base aparte, DEMO_DB).
CREATE TABLE IF NOT EXISTS guest_access (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  visits INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
