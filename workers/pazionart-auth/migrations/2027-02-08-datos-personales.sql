-- Ley 1581 de 2012 y Decreto 1074 de 2015: consultas y reclamos de los titulares de datos personales,
-- con sus plazos legales (consulta: 10 días hábiles, prorrogable 5; reclamo: 15 días hábiles, prorrogable 8).
CREATE TABLE IF NOT EXISTS data_requests (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,                  -- consulta | reclamo | rectificacion | supresion | revocatoria
  holder_name TEXT NOT NULL,
  holder_doc TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT '',    -- correo, WhatsApp, presencial, web
  description TEXT NOT NULL,
  received_on TEXT NOT NULL,
  due_on TEXT NOT NULL,
  extended INTEGER NOT NULL DEFAULT 0,
  extension_reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'abierta', -- abierta | respondida
  response TEXT NOT NULL DEFAULT '',
  responded_on TEXT,
  responded_by_name TEXT NOT NULL DEFAULT '',
  file_key TEXT,
  file_name TEXT,
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_data_requests_status ON data_requests (status, due_on);
