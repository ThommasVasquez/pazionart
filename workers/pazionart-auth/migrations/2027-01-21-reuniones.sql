-- Reuniones: llamadas y videollamadas (Cloudflare RealtimeKit) con acta por IA.
CREATE TABLE IF NOT EXISTS meetings (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'video',
  chat_room_id TEXT,
  created_by TEXT NOT NULL,
  rtk_meeting_id TEXT,
  invited TEXT,
  status TEXT NOT NULL DEFAULT 'waiting',
  started_at TEXT NOT NULL,
  live_at TEXT,
  ended_at TEXT,
  acta_json TEXT,
  acta_error TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_meetings_rtk ON meetings (rtk_meeting_id);
CREATE INDEX IF NOT EXISTS idx_meetings_status ON meetings (status, updated_at);
CREATE TABLE IF NOT EXISTS meeting_people (
  meeting_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  rtk_participant_id TEXT,
  joined_at TEXT,
  left_at TEXT,
  PRIMARY KEY (meeting_id, user_id)
);
CREATE TABLE IF NOT EXISTS realtime_config (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);
ALTER TABLE chat_messages ADD COLUMN meeting_id TEXT;
