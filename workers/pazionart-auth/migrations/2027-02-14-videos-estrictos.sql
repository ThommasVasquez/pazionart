-- Videos de capacitación sin pausa ni adelanto: cuándo empezó cada video y cuántas veces tuvo que reiniciar.
ALTER TABLE training_attendance ADD COLUMN progress_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE training_attendance ADD COLUMN restarts INTEGER NOT NULL DEFAULT 0;
