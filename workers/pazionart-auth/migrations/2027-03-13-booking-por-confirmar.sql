-- Booking no les cobra a los huéspedes: cada reserva se confirma hablando con ellos.
ALTER TABLE reservations ADD COLUMN contact_status TEXT NOT NULL DEFAULT ''; -- '' | escrito | respondio | no_responde
ALTER TABLE reservations ADD COLUMN contact_at TEXT;
ALTER TABLE reservations ADD COLUMN contact_by TEXT;
ALTER TABLE reservations ADD COLUMN contact_by_name TEXT NOT NULL DEFAULT '';
ALTER TABLE reservations ADD COLUMN pay_on_arrival INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reservations ADD COLUMN unconfirmed_notice_at TEXT;
-- Las que ya habían entrado solas como confirmadas, sin que nadie las tocara.
UPDATE reservations SET status = 'pendiente' WHERE source = 'booking' AND created_by = 'ical' AND status = 'confirmada' AND created_at = updated_at
  AND check_in >= date('now', '-5 hours') AND id NOT IN (SELECT reservation_id FROM reservation_payments);
