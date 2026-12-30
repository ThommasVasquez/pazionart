-- Autorización previa de horas extra (enfoque "marcar y avisar": no bloquea, avisa y deja rastro).
-- El permiso configurable "Autorizar horas extra" NO necesita columna nueva: usa el sistema de
-- caps existente (users.permissions_json → caps.canAuthorizeOvertime), administrable desde «Permisos».
-- Esta migración solo crea la tabla de solicitudes/autorizaciones.

CREATE TABLE IF NOT EXISTS overtime_authorizations (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,          -- employee_records.id (quién hará/hizo las extras)
  requested_by TEXT,                  -- users.id de quien la registró
  requested_by_name TEXT,
  work_date TEXT NOT NULL,            -- fecha del turno con extras (YYYY-MM-DD)
  type TEXT NOT NULL,                 -- extra_diurna, extra_nocturna, recargo_nocturno, etc.
  hours REAL NOT NULL,               -- horas estimadas
  reason TEXT,                        -- motivo
  status TEXT NOT NULL DEFAULT 'pendiente',  -- pendiente | aprobada | rechazada
  decided_by TEXT,
  decided_by_name TEXT,
  decided_at TEXT,
  decision_note TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_ot_auth_emp ON overtime_authorizations (employee_id, work_date);
CREATE INDEX IF NOT EXISTS idx_ot_auth_status ON overtime_authorizations (status);
