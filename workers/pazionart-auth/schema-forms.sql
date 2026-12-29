-- Creador de formularios (módulo Formularios de la intranet).
-- Vive en la base principal de la intranet: DB = pazionart-accounts.
-- El equipo crea formularios; el público responde por un link con token.

CREATE TABLE IF NOT EXISTS forms (
  id              TEXT PRIMARY KEY,
  token           TEXT UNIQUE NOT NULL,       -- token del link público para responder
  title           TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  schema_json     TEXT NOT NULL DEFAULT '[]', -- arreglo de campos (tipo, etiqueta, opciones, requerido…)
  settings_json   TEXT NOT NULL DEFAULT '{}', -- {confirmacion, etc.}
  status          TEXT NOT NULL DEFAULT 'draft', -- draft | open | closed
  created_by      TEXT DEFAULT '',
  created_by_name TEXT DEFAULT '',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_forms_updated ON forms (updated_at DESC);

CREATE TABLE IF NOT EXISTS form_responses (
  id           TEXT PRIMARY KEY,
  form_id      TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  answers_json TEXT NOT NULL DEFAULT '{}',    -- { campoId: valor | valor[] }
  meta_json    TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_form_responses_form ON form_responses (form_id, created_at DESC);
