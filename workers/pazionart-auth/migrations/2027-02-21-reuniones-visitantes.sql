-- Reuniones con personas sin cuenta: un enlace por reunión que deja de servir al terminar.
ALTER TABLE meetings ADD COLUMN guest_key TEXT;   -- clave del enlace (null: sin enlace o desactivado)
CREATE UNIQUE INDEX IF NOT EXISTS idx_meetings_guest_key ON meetings(guest_key) WHERE guest_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS meeting_guests (
  id TEXT PRIMARY KEY,                -- gst_… (también es su identificador en la sala de video)
  meeting_id TEXT NOT NULL,
  name TEXT NOT NULL,
  pass_hash TEXT NOT NULL,            -- para volver a entrar desde el mismo navegador sin duplicarse
  rtk_participant_id TEXT,
  consent_at TEXT NOT NULL,           -- cuándo aceptó la transcripción y el uso de su nombre
  joined_at TEXT,
  left_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_meeting_guests_meeting ON meeting_guests(meeting_id);
