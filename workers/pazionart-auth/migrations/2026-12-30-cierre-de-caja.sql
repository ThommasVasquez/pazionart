-- Cierre de caja diario del restaurante y la tienda.
CREATE TABLE IF NOT EXISTS cash_closings (
  day TEXT PRIMARY KEY NOT NULL,          -- YYYY-MM-DD (Bogotá)
  expected_json TEXT NOT NULL DEFAULT '{}',
  opening_cash INTEGER NOT NULL DEFAULT 0, -- base con la que abrió la caja
  cash_out INTEGER NOT NULL DEFAULT 0,     -- salidas de efectivo del día (compras, vueltos, retiros)
  cash_out_notes TEXT NOT NULL DEFAULT '',
  counted_cash INTEGER NOT NULL DEFAULT 0,
  counted_card INTEGER NOT NULL DEFAULT 0,
  counted_transfer INTEGER NOT NULL DEFAULT 0,
  diff_cash INTEGER NOT NULL DEFAULT 0,
  diff_card INTEGER NOT NULL DEFAULT 0,
  diff_transfer INTEGER NOT NULL DEFAULT 0,
  diff_total INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  closed_by TEXT NOT NULL,
  closed_by_name TEXT NOT NULL,
  closed_at TEXT NOT NULL
);
