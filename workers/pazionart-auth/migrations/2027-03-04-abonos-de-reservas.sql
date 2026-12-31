-- Abonos, devoluciones y abonos aplicados a la cuenta de una reserva. Nada se borra: un error se anula con su motivo.
CREATE TABLE IF NOT EXISTS reservation_payments (
  id TEXT PRIMARY KEY NOT NULL, reservation_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'abono', -- abono | devolucion | aplicado (restaurante: se descontó de la cuenta de la mesa)
  paid_on TEXT NOT NULL, amount_cop INTEGER NOT NULL, method TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '',
  created_by TEXT, created_by_name TEXT NOT NULL, created_at TEXT NOT NULL,
  voided_at TEXT, voided_by_name TEXT, void_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_reservation_payments_res ON reservation_payments (reservation_id);
CREATE INDEX IF NOT EXISTS idx_reservation_payments_day ON reservation_payments (paid_on);
