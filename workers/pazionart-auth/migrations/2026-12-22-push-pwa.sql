-- App instalable (PWA): suscripciones de notificaciones push por dispositivo
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions (user_id);
-- Preferencias de qué notificaciones llegan al celular (las urgentes siempre llegan)
ALTER TABLE users ADD COLUMN notify_prefs_json TEXT NOT NULL DEFAULT '{}';
-- Marca de envío push (los anuncios programados se envían al publicarse, vía cron)
ALTER TABLE notifications ADD COLUMN pushed_at TEXT;
