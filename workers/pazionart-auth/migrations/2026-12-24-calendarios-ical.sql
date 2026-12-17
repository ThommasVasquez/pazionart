-- Sincronización de calendarios con Airbnb y Booking (iCal) y fechas reales en pagos web.
CREATE TABLE IF NOT EXISTS ical_feeds (
  id TEXT PRIMARY KEY NOT NULL,
  chalet TEXT NOT NULL,            -- susurros | aroma | bruma
  platform TEXT NOT NULL,          -- airbnb | booking
  import_url TEXT NOT NULL DEFAULT '',
  export_token TEXT NOT NULL UNIQUE,
  last_sync_at TEXT,
  last_status TEXT NOT NULL DEFAULT '',
  last_error TEXT NOT NULL DEFAULT '',
  events_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (chalet, platform)
);
ALTER TABLE reservations ADD COLUMN ical_feed_id TEXT;
ALTER TABLE reservations ADD COLUMN external_uid TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_ical ON reservations (ical_feed_id, external_uid) WHERE ical_feed_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reservations_space_dates ON reservations (space_name, check_in);
ALTER TABLE web_payments ADD COLUMN check_in TEXT;
ALTER TABLE web_payments ADD COLUMN check_out TEXT;
