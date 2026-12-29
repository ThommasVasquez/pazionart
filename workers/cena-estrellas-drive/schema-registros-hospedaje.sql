-- Formularios de registro y aceptación de huéspedes (pazionart.com/registro).
-- Se guarda en la MISMA base que la Cena bajo las estrellas:
--   REGISTROS_DB = cena-estrellas-registros (349e39ee-d77d-4b74-b57b-69fc58ac8e5f).
-- La intranet (Formularios › Huéspedes) lo lee por pazionart-auth.
CREATE TABLE IF NOT EXISTS registros_hospedaje (
  id            TEXT PRIMARY KEY,
  created_at    TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  doc_type      TEXT DEFAULT '',
  doc_number    TEXT DEFAULT '',
  phone         TEXT DEFAULT '',
  email         TEXT DEFAULT '',
  city          TEXT DEFAULT '',
  chalet        TEXT DEFAULT '',
  check_in      TEXT DEFAULT '',
  check_out     TEXT DEFAULT '',
  guests        INTEGER,
  accept_rules  INTEGER NOT NULL DEFAULT 0,
  data_consent  INTEGER NOT NULL DEFAULT 0,
  source        TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_registros_hospedaje_created_at
  ON registros_hospedaje (created_at DESC);
