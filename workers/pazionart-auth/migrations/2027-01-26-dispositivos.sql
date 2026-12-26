-- Dispositivos autorizados por Sergio, inicios de sesión en espera y bitácora de actividad.
--
-- Cada navegador o app guarda una llave al azar (localStorage «pazionart_device_id»);
-- aquí solo queda su hash. Un dispositivo nuevo entra solo cuando Sergio lo aprueba.
-- Las sesiones que ya existían siguen válidas: su dispositivo se registra como
-- aprobado (source = 'legacy') la primera vez que la app envía su llave.
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | revoked
  source TEXT NOT NULL DEFAULT 'request', -- request | legacy
  ip TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT,
  notified_at TEXT,
  last_seen_at TEXT,
  last_ip TEXT NOT NULL DEFAULT '',
  last_city TEXT NOT NULL DEFAULT '',
  last_region TEXT NOT NULL DEFAULT '',
  last_country TEXT NOT NULL DEFAULT '',
  UNIQUE (user_id, key_hash),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_devices_status ON devices (status, created_at);

-- Contraseña correcta desde un dispositivo sin aprobar: el token espera aquí y pasa
-- a «sessions» cuando Sergio aprueba (así ningún otro worker lo acepta antes).
CREATE TABLE IF NOT EXISTS pending_logins (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_logins_device ON pending_logins (device_id);

ALTER TABLE sessions ADD COLUMN device_id TEXT;

-- Todo lo que hace cada persona en la app o la web (cada llamada a la API y cada
-- sección abierta), con dispositivo y ubicación aproximada. Se guarda un año.
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  user_name TEXT NOT NULL DEFAULT '',
  device_id TEXT,
  device_label TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'api', -- api | view | login
  method TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  status INTEGER,
  ip TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log (user_id, id);
