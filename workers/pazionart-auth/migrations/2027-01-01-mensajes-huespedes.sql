-- Mensajes a huéspedes: plantillas editables y registro de envíos.
CREATE TABLE IF NOT EXISTS guest_message_templates (
  kind TEXT PRIMARY KEY NOT NULL,      -- confirmacion | llegada | resena
  body TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS guest_messages_sent (
  reservation_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp', -- whatsapp | correo | plataforma | omitido
  sent_by_name TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (reservation_id, kind)
);
