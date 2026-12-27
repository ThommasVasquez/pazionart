-- Contabilidad por partida doble: plan de cuentas (PUC), comprobantes inalterables, cierres de mes y parámetros.
CREATE TABLE IF NOT EXISTS acc_accounts (
  code TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  custom INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS acc_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT
);
-- Un comprobante contabilizado nunca se edita ni se borra (C. Co. arts. 56 y 57): se anula con otro.
CREATE TABLE IF NOT EXISTS acc_vouchers (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL,            -- VT ventas | FA alojamiento | RC recibo | CC compra | CE egreso | NM nómina | AJ ajuste | AN anulación
  year TEXT NOT NULL,
  consecutive INTEGER NOT NULL,
  number TEXT NOT NULL,
  date TEXT NOT NULL,
  period TEXT NOT NULL,          -- YYYY-MM
  description TEXT NOT NULL,
  source TEXT NOT NULL,          -- auto | manual | anulacion
  source_key TEXT,               -- documento de origen (p. ej. pay:abc) para no contabilizarlo dos veces
  source_version INTEGER NOT NULL DEFAULT 1,
  content_hash TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'contabilizado', -- contabilizado | anulado
  reverses_id TEXT,
  reversed_by TEXT,
  total_cop INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_acc_vouchers_number ON acc_vouchers (type, year, consecutive);
CREATE UNIQUE INDEX IF NOT EXISTS idx_acc_vouchers_source ON acc_vouchers (source_key, source_version);
CREATE INDEX IF NOT EXISTS idx_acc_vouchers_period ON acc_vouchers (period, date);
CREATE TABLE IF NOT EXISTS acc_entries (
  id TEXT PRIMARY KEY NOT NULL,
  voucher_id TEXT NOT NULL,
  line INTEGER NOT NULL,
  account_code TEXT NOT NULL,
  third_id TEXT NOT NULL DEFAULT '',
  third_name TEXT NOT NULL DEFAULT '',
  cost_center TEXT NOT NULL DEFAULT 'general',
  description TEXT NOT NULL DEFAULT '',
  debit INTEGER NOT NULL DEFAULT 0,
  credit INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_acc_entries_voucher ON acc_entries (voucher_id);
CREATE INDEX IF NOT EXISTS idx_acc_entries_account ON acc_entries (account_code);
CREATE INDEX IF NOT EXISTS idx_acc_entries_third ON acc_entries (third_id);
CREATE TABLE IF NOT EXISTS acc_periods (
  period TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL DEFAULT 'cerrado', -- cerrado | abierto (reabierto)
  closed_by_name TEXT,
  closed_at TEXT,
  reopened_by_name TEXT,
  reopened_at TEXT,
  reopen_reason TEXT NOT NULL DEFAULT ''
);
