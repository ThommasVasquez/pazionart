-- Respuestas en hilo (un nivel) y «Me apaziona» en los comentarios
ALTER TABLE announcement_comments ADD COLUMN parent_id TEXT;
CREATE INDEX IF NOT EXISTS idx_ann_comments_parent ON announcement_comments (parent_id);
CREATE TABLE IF NOT EXISTS comment_reactions (
  comment_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (comment_id, user_id)
);
