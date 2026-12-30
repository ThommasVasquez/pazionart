-- Adjuntos: permitir "adjuntar un enlace" además de subir el archivo.
-- Una fila de enlace tiene file_key = '' y link_url con la URL (no ocupa R2).
ALTER TABLE attachments ADD COLUMN link_url TEXT;
