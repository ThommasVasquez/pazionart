-- Banco de contenido: carpetas (con subcarpetas) y link público de subida por carpeta.
-- Aplicar una sola vez:
--   npx wrangler d1 execute pazionart-accounts --remote --file migrations/2026-12-16-banco-carpetas.sql

CREATE TABLE IF NOT EXISTS content_folders (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  parent_id TEXT,                 -- NULL = raíz del banco
  upload_token TEXT UNIQUE,       -- token del link público (NULL = nunca creado)
  upload_enabled INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_content_folders_parent ON content_folders (parent_id);

-- Pieza dentro de una carpeta (NULL = raíz).
ALTER TABLE content_assets ADD COLUMN folder_id TEXT;
CREATE INDEX IF NOT EXISTS idx_content_assets_folder ON content_assets (folder_id);
