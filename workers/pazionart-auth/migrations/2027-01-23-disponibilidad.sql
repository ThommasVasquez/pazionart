-- Disponibilidad de cada persona (aura de la foto): {"mode":"turnos"|"siempre","off":true|false}.
-- «turnos» sigue los turnos publicados; «siempre» = de turno 24/7; «off» = fuera de horario puesto a mano.
ALTER TABLE users ADD COLUMN availability_json TEXT NOT NULL DEFAULT '{}';
