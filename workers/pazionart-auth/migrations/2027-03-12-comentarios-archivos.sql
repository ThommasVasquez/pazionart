-- Fotos, videos, audios y PDF en los comentarios de los anuncios. Una sola vez, antes de publicar el worker.
ALTER TABLE announcement_comments ADD COLUMN files_json TEXT;
