-- Menciones (@persona) dentro de los comentarios de anuncios
ALTER TABLE announcement_comments ADD COLUMN mentions_json TEXT NOT NULL DEFAULT '[]';
