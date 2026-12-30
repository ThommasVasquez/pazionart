-- Cambios que un invitado hizo sobre la muestra y esperan el visto bueno de Sergio.
-- Al aprobar se repite la petición guardada contra la base de muestra; nunca toca los datos de la empresa.
CREATE TABLE IF NOT EXISTS guest_changes (
  id TEXT PRIMARY KEY,
  access_id TEXT NOT NULL DEFAULT '',        -- gac_…; vacío: página pública de la muestra
  guest_name TEXT NOT NULL,
  method TEXT NOT NULL,
  path TEXT NOT NULL,                        -- ruta con su consulta
  content_type TEXT NOT NULL DEFAULT '',     -- 'form' cuando era un formulario (body = pares en JSON)
  body TEXT NOT NULL DEFAULT '',             -- se borra al decidir
  title TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '[]',   -- [[campo, valor], …] para leerlo sin abrir la muestra
  status TEXT NOT NULL DEFAULT 'pendiente',  -- pendiente | aplicando | aprobado | rechazado | error | vencido
  result TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by_name TEXT
);
CREATE INDEX IF NOT EXISTS idx_guest_changes_status ON guest_changes(status, created_at);
CREATE INDEX IF NOT EXISTS idx_guest_changes_access ON guest_changes(access_id, created_at);
-- Qué ve y qué puede cada enlace de invitado (lo ajusta Sergio en Permisos). Vacío = toda la muestra.
ALTER TABLE guest_access ADD COLUMN permissions_json TEXT;
