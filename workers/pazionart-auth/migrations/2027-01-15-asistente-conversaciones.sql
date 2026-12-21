-- Asistente: las conversaciones se guardan en el servidor para seguirlas desde cualquier dispositivo (PC, celular).
-- Cada conversación es solo de quien la escribió. Se guardan las 40 más recientes por persona.
CREATE TABLE IF NOT EXISTS assistant_chats (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assistant_chats_user ON assistant_chats (user_id, updated_at);

CREATE TABLE IF NOT EXISTS assistant_chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL,
  role TEXT NOT NULL,            -- user | model
  text TEXT NOT NULL DEFAULT '',
  files_json TEXT,               -- adjuntos: [{ id, name, mime }]
  actions_json TEXT,             -- tarjetas propuestas; su estado se lee de assistant_actions
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assistant_chat_messages_chat ON assistant_chat_messages (chat_id, id);

-- Mensaje de la tarjeta ya confirmada («Reserva guardada…»), para verlo igual en el otro dispositivo.
ALTER TABLE assistant_actions ADD COLUMN result_message TEXT;
