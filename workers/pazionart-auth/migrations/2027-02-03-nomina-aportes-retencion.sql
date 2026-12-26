-- Retención en la fuente por salarios (procedimiento 1): deducciones y rentas exentas que reporta cada persona.
ALTER TABLE employee_records ADD COLUMN rf_dependents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE employee_records ADD COLUMN rf_housing_cop INTEGER NOT NULL DEFAULT 0;
ALTER TABLE employee_records ADD COLUMN rf_health_cop INTEGER NOT NULL DEFAULT 0;
ALTER TABLE employee_records ADD COLUMN rf_voluntary_cop INTEGER NOT NULL DEFAULT 0;
