-- Mensajes al estilo WhatsApp: chats directos, reacciones, mensajes editados o reenviados y «eliminar para mí».
ALTER TABLE chat_rooms ADD COLUMN direct_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_rooms_direct ON chat_rooms(direct_key) WHERE direct_key IS NOT NULL;
ALTER TABLE chat_messages ADD COLUMN edited_at TEXT;
ALTER TABLE chat_messages ADD COLUMN forwarded INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS chat_reactions (
  message_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);
CREATE TABLE IF NOT EXISTS chat_hidden (
  user_id TEXT NOT NULL,
  message_id INTEGER NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, message_id)
);
