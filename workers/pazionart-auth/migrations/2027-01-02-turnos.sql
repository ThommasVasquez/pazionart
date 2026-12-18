-- Turnos del equipo (horario semanal), base para horas extra, recargos y dominicales.
CREATE TABLE IF NOT EXISTS staff_shifts (
  id TEXT PRIMARY KEY NOT NULL,
  employee_id TEXT NOT NULL,
  shift_date TEXT NOT NULL,          -- YYYY-MM-DD (día en que empieza)
  start_time TEXT NOT NULL,          -- HH:MM
  end_time TEXT NOT NULL,            -- HH:MM (si es menor o igual al inicio, termina al día siguiente)
  break_minutes INTEGER NOT NULL DEFAULT 0,
  area TEXT NOT NULL DEFAULT 'general',
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_date ON staff_shifts (shift_date);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_emp ON staff_shifts (employee_id, shift_date);
