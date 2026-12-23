-- Alistamientos pedidos a mano (sin reserva): quién lo pidió y para qué.
-- Su reservation_id es 'manual:<id>' para no chocar con los que salen de las reservas.
ALTER TABLE chalet_turnovers ADD COLUMN requested_by_name TEXT NOT NULL DEFAULT '';
ALTER TABLE chalet_turnovers ADD COLUMN request_note TEXT NOT NULL DEFAULT '';
