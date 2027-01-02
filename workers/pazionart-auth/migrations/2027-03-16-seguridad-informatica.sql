-- Seguridad informática: el único equipo que puede abrir copias, y los permisos cortos que da al responder el reto.
-- lock_json solo tiene partes públicas o envueltas: con esto no se abre ninguna copia.
CREATE TABLE IF NOT EXISTS security_device (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  device_id TEXT NOT NULL,
  device_label TEXT NOT NULL DEFAULT '',
  lock_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS security_tokens (
  token_hash TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
