-- Emoji propio de la insignia junto a la foto; vacío = automático según el cargo.
ALTER TABLE users ADD COLUMN badge_emoji TEXT NOT NULL DEFAULT '';
