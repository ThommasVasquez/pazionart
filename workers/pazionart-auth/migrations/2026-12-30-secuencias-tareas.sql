-- Secuencias de tareas (Operación diaria): pasos encadenados con relevo automático
-- + plantillas reutilizables. Cada paso se materializa como una tarea normal
-- (tabla tasks) al activarse; al completarse, se activa solo el siguiente paso.

CREATE TABLE IF NOT EXISTS task_sequences (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  steps_json TEXT NOT NULL DEFAULT '[]',
  current_step INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'en_curso',   -- en_curso | terminada | cancelada
  created_by TEXT,
  created_by_name TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_task_sequences_status ON task_sequences(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS sequence_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  steps_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sequence_templates_updated ON sequence_templates(updated_at DESC);

-- Enlace de cada tarea con su secuencia (nulo = tarea suelta de siempre).
ALTER TABLE tasks ADD COLUMN sequence_id TEXT;
ALTER TABLE tasks ADD COLUMN seq_step INTEGER;
CREATE INDEX IF NOT EXISTS idx_tasks_sequence ON tasks(sequence_id);
