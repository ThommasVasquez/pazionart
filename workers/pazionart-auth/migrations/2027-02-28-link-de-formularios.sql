-- Link propio de un formulario: pazionart.com/<slug>. NULL = solo el link largo.
ALTER TABLE forms ADD COLUMN slug TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_forms_slug ON forms (slug) WHERE slug IS NOT NULL;
