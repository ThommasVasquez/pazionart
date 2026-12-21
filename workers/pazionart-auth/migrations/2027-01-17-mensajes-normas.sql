-- Normas de uso de Mensajes: quién las aceptó, qué versión y cuándo (prueba de la autorización, Ley 1581 de 2012).
CREATE TABLE IF NOT EXISTS chat_terms (
  user_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  accepted_at TEXT NOT NULL,
  user_agent TEXT,
  PRIMARY KEY (user_id, version)
);
