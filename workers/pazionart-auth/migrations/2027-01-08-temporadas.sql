-- Precios por temporada: recargo (o descuento) por noche sobre la tarifa base de la página, y mínimo de noches.
CREATE TABLE IF NOT EXISTS price_seasons (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,          -- primera noche (YYYY-MM-DD)
  end_date TEXT NOT NULL,            -- última noche, incluida
  chalets TEXT NOT NULL DEFAULT 'todos',  -- 'todos' o lista separada por comas: susurros,aroma,bruma
  pct INTEGER NOT NULL DEFAULT 0,    -- -50 a 200
  min_nights INTEGER NOT NULL DEFAULT 1,
  source_key TEXT,                   -- sugerencias: puente-2027-01-12, semana-santa-2027, alta-2027
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_price_seasons_dates ON price_seasons (start_date, end_date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_price_seasons_source ON price_seasons (source_key) WHERE source_key IS NOT NULL;
