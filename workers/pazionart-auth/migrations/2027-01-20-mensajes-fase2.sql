-- Mensajes, fase 2 al estilo WhatsApp: fijar chats, marcarlos como no leídos y «escribiendo…».
ALTER TABLE chat_members ADD COLUMN pinned_at TEXT;
ALTER TABLE chat_members ADD COLUMN marked_unread INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS chat_typing (
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  state TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (room_id, user_id)
);
