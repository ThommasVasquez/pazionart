-- Reacción «Me apaziona» (corazón Pazionart) en los anuncios: una por persona.
CREATE TABLE IF NOT EXISTS announcement_reactions (
  announcement_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (announcement_id, user_id)
);
