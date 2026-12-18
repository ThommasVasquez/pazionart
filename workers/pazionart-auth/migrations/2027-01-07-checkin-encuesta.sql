-- Portal del huésped: un enlace por reserva para el check-in digital (antes de llegar) y la encuesta (después de salir).
CREATE TABLE IF NOT EXISTS guest_portal (
  reservation_id TEXT PRIMARY KEY NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
-- Datos de registro (TRA / SIRE). guests_json: [{firstName,lastName,docType,docNumber,nationality,birthDate,residenceCity,residenceCountry}]
CREATE TABLE IF NOT EXISTS guest_checkins (
  reservation_id TEXT PRIMARY KEY NOT NULL,
  guests_json TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  origin_city TEXT NOT NULL DEFAULT '',
  next_destination TEXT NOT NULL DEFAULT '',
  trip_reason TEXT NOT NULL DEFAULT '',
  transport TEXT NOT NULL DEFAULT '',
  vehicle_plate TEXT NOT NULL DEFAULT '',
  arrival_time TEXT NOT NULL DEFAULT '',
  requests TEXT NOT NULL DEFAULT '',
  consent_at TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reported_sire_at TEXT,
  reported_tra_at TEXT,
  reported_by_name TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS guest_surveys (
  reservation_id TEXT PRIMARY KEY NOT NULL,
  score INTEGER NOT NULL,              -- 1 a 5
  ratings_json TEXT NOT NULL DEFAULT '{}',  -- limpieza, atencion, comodidad, ubicacion, restaurante (1 a 5)
  comment TEXT NOT NULL DEFAULT '',
  recommend INTEGER,                   -- 0 a 10
  followed_up_at TEXT,
  followed_up_by_name TEXT NOT NULL DEFAULT '',
  follow_up_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS guest_settings (
  key TEXT PRIMARY KEY NOT NULL,       -- review_google | review_tripadvisor | checkin_time | checkout_time | establishment_rnt
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
