-- Menú del Día rotativo (2 semanas, Lunes a Viernes, ciclo de 4 meses)
-- Restaurante Pazionart · Intranet

CREATE TABLE IF NOT EXISTS rest_daily_menu_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cycle_label TEXT NOT NULL DEFAULT 'Ciclo 4 meses · Rotación quincenal',
  week1_anchor_monday TEXT NOT NULL DEFAULT '2026-12-14',
  cycle_months INTEGER NOT NULL DEFAULT 4,
  whatsapp_number TEXT NOT NULL DEFAULT '+57 313 5207191',
  instagram_handle TEXT NOT NULL DEFAULT '@pazionart',
  price_cop INTEGER NOT NULL DEFAULT 0,
  lunch_hours TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rest_daily_menus (
  id TEXT PRIMARY KEY NOT NULL,
  week_no INTEGER NOT NULL CHECK (week_no IN (1, 2)),
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 5),
  day_name TEXT NOT NULL,
  soups_json TEXT NOT NULL DEFAULT '[]',
  proteins_json TEXT NOT NULL DEFAULT '[]',
  special_note TEXT NOT NULL DEFAULT '',
  sides_json TEXT NOT NULL DEFAULT '[]',
  image_r2_key TEXT NOT NULL DEFAULT '',
  image_mime TEXT NOT NULL DEFAULT 'image/jpeg',
  image_name TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  UNIQUE(week_no, day_of_week)
);

CREATE INDEX IF NOT EXISTS idx_rest_daily_menus_slot ON rest_daily_menus (week_no, day_of_week);
