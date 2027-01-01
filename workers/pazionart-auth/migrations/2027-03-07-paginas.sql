-- Páginas y tareas en un solo espacio. Se corre una sola vez, antes de publicar el worker.

-- Páginas: notas, guías y tablas del equipo, unas dentro de otras.
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  root_id TEXT NOT NULL,                    -- página principal: de ella salen los permisos de todo lo que lleva adentro
  parent_id TEXT,
  title TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '',
  blocks_json TEXT NOT NULL DEFAULT '[]',
  search_text TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL DEFAULT 'equipo',     -- equipo | privada (solo cuenta el de la principal)
  team_edit INTEGER NOT NULL DEFAULT 1,     -- 1: cualquiera del equipo edita · 0: solo quien la creó y Dirección
  sort INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL DEFAULT '',
  updated_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  deleted_with TEXT                         -- página que se mandó a la papelera y arrastró a esta
);
CREATE INDEX IF NOT EXISTS idx_pages_root ON pages(root_id);
CREATE INDEX IF NOT EXISTS idx_pages_parent ON pages(parent_id, sort);
CREATE TABLE IF NOT EXISTS page_versions (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '',
  blocks_json TEXT NOT NULL,
  saved_by_name TEXT NOT NULL DEFAULT '',
  saved_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_page_versions_page ON page_versions(page_id, saved_at DESC);
CREATE TABLE IF NOT EXISTS page_files (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_page_files_page ON page_files(page_id);
