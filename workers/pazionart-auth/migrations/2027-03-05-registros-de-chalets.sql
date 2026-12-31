-- Registros que los huéspedes llenan en pazionart.com/registro-chalets. El equipo los convierte en reserva sin volver a escribir los datos.
CREATE TABLE IF NOT EXISTS stay_requests (
  id TEXT PRIMARY KEY NOT NULL, client_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'nueva', -- nueva | registrada | descartada
  chalet TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL,
  guests_json TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL DEFAULT '',
  trip_reason TEXT NOT NULL DEFAULT '', next_destination TEXT NOT NULL DEFAULT '', arrival_time TEXT NOT NULL DEFAULT '',
  decoration TEXT NOT NULL DEFAULT 'no', decoration_note TEXT NOT NULL DEFAULT '', breakfast INTEGER NOT NULL DEFAULT 0, requests TEXT NOT NULL DEFAULT '', heard_from TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'es', consent_at TEXT NOT NULL, rules_at TEXT NOT NULL,
  reservation_id TEXT, handled_by_name TEXT, handled_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stay_requests_status ON stay_requests (status, created_at);
CREATE INDEX IF NOT EXISTS idx_stay_requests_reservation ON stay_requests (reservation_id);
