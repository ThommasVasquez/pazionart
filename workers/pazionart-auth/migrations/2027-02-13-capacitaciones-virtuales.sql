-- Capacitaciones virtuales: material (enlaces y archivos), evaluación con puntaje mínimo y plazo.
ALTER TABLE trainings ADD COLUMN modality TEXT NOT NULL DEFAULT 'presencial';
ALTER TABLE trainings ADD COLUMN materials_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE trainings ADD COLUMN quiz_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE trainings ADD COLUMN pass_score INTEGER NOT NULL DEFAULT 80;
ALTER TABLE trainings ADD COLUMN due_date TEXT;
ALTER TABLE training_attendance ADD COLUMN viewed_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE training_attendance ADD COLUMN score INTEGER;
ALTER TABLE training_attendance ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
