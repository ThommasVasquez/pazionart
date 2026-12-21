-- Centro de mensajes de la intranet: conversaciones públicas y privadas, ramas por
-- departamento, adjuntos, notas de voz, confirmaciones de entrega y de lectura.

-- Salas. Una rama es una sala con parent_id (solo un nivel). last_seq cuenta los
-- mensajes de la sala: con él se calculan no leídos sin recorrer mensajes.
CREATE TABLE IF NOT EXISTS chat_rooms (
  id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT,
  title TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seq INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_parent ON chat_rooms (parent_id);

-- Integrantes y cursores. En las privadas is_member = 1 da acceso; en las públicas
-- la fila se crea sola al recibir mensajes (is_member = 0) y guarda entregas, lectura y silencio.
CREATE TABLE IF NOT EXISTS chat_members (
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  is_member INTEGER NOT NULL DEFAULT 0,
  muted INTEGER NOT NULL DEFAULT 0,
  delivered_seq INTEGER NOT NULL DEFAULT 0,
  read_seq INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_members_user ON chat_members (user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'text',
  text TEXT NOT NULL DEFAULT '',
  reply_to INTEGER,
  file_key TEXT,
  file_name TEXT,
  file_mime TEXT,
  file_size INTEGER,
  width INTEGER,
  height INTEGER,
  duration_ms INTEGER,
  transcript TEXT,
  created_at TEXT NOT NULL,
  changed_at TEXT,
  deleted_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_messages_room_seq ON chat_messages (room_id, seq);
CREATE INDEX IF NOT EXISTS idx_chat_messages_changed ON chat_messages (room_id, changed_at);

-- Historial de avances de entrega ('d') y lectura ('r'): da la hora exacta de cada confirmación.
CREATE TABLE IF NOT EXISTS chat_marks (
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  upto_seq INTEGER NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_marks_room ON chat_marks (room_id, upto_seq);

-- Notas de voz escuchadas o pasadas a texto, por persona.
CREATE TABLE IF NOT EXISTS chat_heard (
  message_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  via TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

-- Lectura de Dirección en salas privadas en las que no está (modo invisible): solo
-- sirve para sus propios no leídos y nunca se muestra a nadie más.
CREATE TABLE IF NOT EXISTS chat_shadow (
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  read_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (room_id, user_id)
);

-- Conversación de arranque para todo el equipo.
INSERT OR IGNORE INTO chat_rooms (id, parent_id, title, topic, visibility, created_by, created_at, updated_at, last_seq)
VALUES ('crm_general', NULL, 'General', 'Conversación abierta para todo el equipo de Pazionart', 'public', 'usr_paz_sandra', '2026-12-21T12:00:00.000Z', '2026-12-21T12:00:00.000Z', 0);
