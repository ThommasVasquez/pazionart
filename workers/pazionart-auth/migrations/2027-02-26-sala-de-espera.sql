-- Reuniones: quien la abre acepta a cada persona del equipo antes de que entre.
CREATE TABLE IF NOT EXISTS meeting_knocks (
  meeting_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | admitted | denied
  asked_at TEXT NOT NULL,
  seen_at TEXT NOT NULL,                  -- última señal de quien espera; sin señal, deja de mostrarse
  decided_by TEXT,
  decided_at TEXT,
  PRIMARY KEY (meeting_id, user_id)
);
-- Si una reunión programada la inicia otra persona de Dirección, también puede aceptar.
ALTER TABLE meetings ADD COLUMN opened_by TEXT;
