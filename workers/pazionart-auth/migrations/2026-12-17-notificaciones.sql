-- Notificaciones personales: menciones en anuncios, tareas asignadas
-- (las urgentes abren una ventana de aviso) y piezas de contenido asignadas.
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,                 -- mention | task_assigned | content_assigned
  urgent INTEGER NOT NULL DEFAULT 0,  -- 1 = abre la ventana de aviso hasta que la lea
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT '',   -- sección de la intranet a la que lleva
  ref_id TEXT,
  actor_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,           -- un anuncio programado notifica cuando se publica
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications (user_id, read_at);
