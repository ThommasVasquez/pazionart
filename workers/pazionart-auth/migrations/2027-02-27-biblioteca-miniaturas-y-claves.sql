-- Biblioteca: miniatura guardada de cada pieza (así la vista no baja el archivo completo).
ALTER TABLE content_assets ADD COLUMN thumb_key TEXT;
-- Contraseña de una carpeta (cifrada). Solo la pone, cambia o quita quien creó la carpeta.
ALTER TABLE content_folders ADD COLUMN lock_hash TEXT;
-- Carpetas que una sesión ya abrió con la contraseña.
CREATE TABLE IF NOT EXISTS content_folder_unlocks (
  folder_id TEXT NOT NULL,
  session_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,            -- segundos
  PRIMARY KEY (folder_id, session_hash)
);
-- Intentos de contraseña por persona y carpeta.
CREATE TABLE IF NOT EXISTS content_folder_tries (
  folder_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0,
  since INTEGER NOT NULL,                 -- segundos
  PRIMARY KEY (folder_id, user_id)
);
