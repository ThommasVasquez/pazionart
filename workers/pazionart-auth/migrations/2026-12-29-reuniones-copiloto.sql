-- Reuniones: programación, duración estimada / tiempo libre, orden del día (agenda)
-- y copiloto por IA. Columnas aditivas sobre la tabla meetings existente.
ALTER TABLE meetings ADD COLUMN scheduled_at TEXT;
ALTER TABLE meetings ADD COLUMN planned_minutes INTEGER;
ALTER TABLE meetings ADD COLUMN agenda_json TEXT;
ALTER TABLE meetings ADD COLUMN reminded_at TEXT;
