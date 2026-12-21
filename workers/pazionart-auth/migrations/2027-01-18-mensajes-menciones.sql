-- Menciones @ en Mensajes: a quién se nombró en cada mensaje (para avisarle y marcar la sala).
ALTER TABLE chat_messages ADD COLUMN mentions TEXT;
CREATE TABLE IF NOT EXISTS chat_mentions (
  message_id INTEGER NOT NULL,
  room_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_mentions_user ON chat_mentions(user_id, room_id, seq);
