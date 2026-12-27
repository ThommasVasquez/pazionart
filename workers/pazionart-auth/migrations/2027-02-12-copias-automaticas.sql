-- Ajustes generales del sistema (p. ej. cuándo se descargó la última copia de seguridad).
CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
