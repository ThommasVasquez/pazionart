-- Rescate con Intranet®: quién pidió recuperar el acceso, quién lo verificó y cómo terminó.
-- delivery son las llaves cerradas para el equipo que pidió: el servidor no las puede abrir.
CREATE TABLE IF NOT EXISTS security_rescues (
  id TEXT PRIMARY KEY,
  pub TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  device_label TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pedida',
  stolen INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  delivery TEXT,
  challenge_hash TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  ready_at TEXT,
  closed_at TEXT,
  closed_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_security_rescues_status ON security_rescues (status, created_at);
