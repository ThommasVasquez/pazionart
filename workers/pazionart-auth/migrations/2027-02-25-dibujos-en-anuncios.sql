-- Responder a la foto de un anuncio con un dibujo encima: la foto rayada queda en un comentario.
ALTER TABLE announcement_comments ADD COLUMN image_key TEXT;
