-- Cobros que se repiten (cada mes, trimestre…) y costos de cada evento para saber cuánto dejó.
CREATE TABLE IF NOT EXISTS recurring_invoices (
  id TEXT PRIMARY KEY NOT NULL, customer_name TEXT NOT NULL, customer_nit TEXT NOT NULL DEFAULT '', customer_contact TEXT NOT NULL DEFAULT '', concept TEXT NOT NULL,
  income_account TEXT NOT NULL DEFAULT '429595', cost_center TEXT NOT NULL DEFAULT 'general', tax TEXT NOT NULL DEFAULT 'none', subtotal_cop INTEGER NOT NULL,
  every_months INTEGER NOT NULL DEFAULT 1, day INTEGER NOT NULL, pay_days INTEGER NOT NULL DEFAULT 5, next_on TEXT NOT NULL, ends_on TEXT,
  status TEXT NOT NULL DEFAULT 'activa', -- activa | pausada | terminada
  created_by TEXT, created_by_name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recurring_next ON recurring_invoices (status, next_on);
CREATE TABLE IF NOT EXISTS event_costs (
  id TEXT PRIMARY KEY NOT NULL, invoice_id TEXT NOT NULL, payable_id TEXT, label TEXT NOT NULL, amount_cop INTEGER NOT NULL, created_by_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_costs_invoice ON event_costs (invoice_id);
CREATE INDEX IF NOT EXISTS idx_event_costs_payable ON event_costs (payable_id);
