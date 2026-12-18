-- Correo dentro de la intranet: buzón de PowerMail conectado por cada persona (JMAP con contraseña de app cifrada).
CREATE TABLE IF NOT EXISTS mail_links (
  user_id TEXT PRIMARY KEY NOT NULL,
  mail_email TEXT NOT NULL DEFAULT '',
  account_id TEXT NOT NULL,
  api_url TEXT NOT NULL,
  download_url TEXT NOT NULL,
  upload_url TEXT NOT NULL,
  cred_iv TEXT NOT NULL,
  cred_enc TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
