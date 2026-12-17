-- Nómina, fase 1: ficha laboral por persona (empleados y contratistas).
-- Datos sensibles: solo Sandra y Sergio los gestionan; cada persona ve la suya.
CREATE TABLE IF NOT EXISTS employee_records (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT UNIQUE,                    -- cuenta de la intranet (opcional)
  full_name TEXT NOT NULL,
  document_type TEXT NOT NULL DEFAULT 'CC', -- CC | CE | PPT | PA | NIT
  document_number TEXT NOT NULL DEFAULT '',
  birth_date TEXT,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  emergency_name TEXT NOT NULL DEFAULT '',
  emergency_phone TEXT NOT NULL DEFAULT '',
  contract_type TEXT NOT NULL,            -- indefinido | fijo | prestacion
  job_title TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL,
  end_date TEXT,                          -- vencimiento (fijo) o fin de contrato
  monthly_pay_cop INTEGER NOT NULL DEFAULT 0, -- salario mensual u honorarios mensuales
  weekly_hours INTEGER,
  eps TEXT NOT NULL DEFAULT '',
  pension_fund TEXT NOT NULL DEFAULT '',
  severance_fund TEXT NOT NULL DEFAULT '',
  arl_risk_level INTEGER,
  compensation_fund TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  bank_account_type TEXT NOT NULL DEFAULT '', -- ahorros | corriente | nequi | daviplata
  bank_account_number TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'activo',  -- activo | retirado
  exit_date TEXT,
  exit_reason TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_employee_records_status ON employee_records (status, full_name);
