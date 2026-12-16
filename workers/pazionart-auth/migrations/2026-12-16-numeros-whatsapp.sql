-- Números y WhatsApp: líneas de la empresa y a quién están asignadas.
-- Aplicar una sola vez:
--   npx wrangler d1 execute pazionart-accounts --remote --file migrations/2026-12-16-numeros-whatsapp.sql

CREATE TABLE IF NOT EXISTS phone_lines (
  id TEXT PRIMARY KEY NOT NULL,
  number TEXT NOT NULL,                 -- como se marca, ej. +57 310 123 4567
  label TEXT NOT NULL DEFAULT '',       -- uso: Reservas, Recepción, Restaurante…
  line_type TEXT NOT NULL DEFAULT 'whatsapp_business', -- whatsapp_business | whatsapp | llamadas
  area TEXT NOT NULL DEFAULT 'general',
  carrier TEXT NOT NULL DEFAULT '',     -- Claro, Movistar, Tigo, WOM…
  plan TEXT NOT NULL DEFAULT '',        -- prepago | pospago | ''
  device_assigned INTEGER NOT NULL DEFAULT 0, -- 1 = la línea va con un celular de la empresa
  device_brand TEXT NOT NULL DEFAULT '',   -- Samsung, Apple, Xiaomi…
  device_model TEXT NOT NULL DEFAULT '',   -- Galaxy A54, iPhone 13…
  device_imei TEXT NOT NULL DEFAULT '',    -- 15 dígitos (*#06# en el celular)
  assignee_user_id TEXT,                -- persona del equipo con cuenta en la intranet
  assignee_name TEXT NOT NULL DEFAULT '', -- o alguien sin cuenta (texto libre)
  assigned_since TEXT,                  -- YYYY-MM-DD
  status TEXT NOT NULL DEFAULT 'activo', -- activo | sin_asignar | suspendido | baja
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by_name TEXT NOT NULL DEFAULT ''
);

-- Historial de entregas: quién tuvo cada línea y desde/hasta cuándo.
CREATE TABLE IF NOT EXISTS phone_line_assignments (
  id TEXT PRIMARY KEY NOT NULL,
  line_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  started_on TEXT,
  ended_on TEXT,
  changed_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_phone_line_assignments_line ON phone_line_assignments (line_id, created_at);
