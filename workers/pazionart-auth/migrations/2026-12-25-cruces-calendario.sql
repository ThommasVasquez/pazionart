-- Qué reservas ya le servimos a cada calendario exportado (para distinguir el "eco"
-- de nuestras propias fechas de una reserva cruzada de verdad).
CREATE TABLE IF NOT EXISTS ical_exports (
  feed_id TEXT NOT NULL,
  reservation_id TEXT NOT NULL,
  first_served_at TEXT NOT NULL,
  PRIMARY KEY (feed_id, reservation_id)
);
