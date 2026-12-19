-- Asistente de la intranet (Gemini): conteo diario de preguntas por persona.
CREATE TABLE IF NOT EXISTS assistant_usage (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  questions INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
