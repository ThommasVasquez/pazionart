-- Contabilidad del restaurante: cómo se repartió cada cobro mixto y en qué se fue el efectivo que salió de la caja.
ALTER TABLE rest_tickets ADD COLUMN payment_split_json TEXT NOT NULL DEFAULT '';   -- {"efectivo":n,"tarjeta":n,"transferencia":n} solo si el pago fue mixto
ALTER TABLE cash_closings ADD COLUMN cash_out_json TEXT NOT NULL DEFAULT '[]';     -- [{"kind","amount","note"}] (ver CASH_OUT_KINDS en accounting.js)
