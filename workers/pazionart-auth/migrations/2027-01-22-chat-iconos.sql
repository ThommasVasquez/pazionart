-- Icono de cada conversación o rama: un emoji o la URL de una foto subida (avatars/<sala>/...).
ALTER TABLE chat_rooms ADD COLUMN icon TEXT;
