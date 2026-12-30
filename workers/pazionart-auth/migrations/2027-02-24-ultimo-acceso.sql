-- Último acceso real: cada vez que la persona abre la intranet (no solo cuando escribe la contraseña).
-- last_access_at: última vez que la abrió o entró a una sección.
-- previous_access_at: último uso de la visita anterior (más de 30 minutos sin uso separan dos visitas).
ALTER TABLE users ADD COLUMN last_access_at TEXT;
ALTER TABLE users ADD COLUMN previous_access_at TEXT;

-- Se recupera lo que ya está en la bitácora (secciones abiertas e inicios de sesión logrados).
UPDATE users SET last_access_at = (
  SELECT MAX(a.created_at) FROM activity_log a
  WHERE a.user_id = users.id AND (a.kind = 'view' OR (a.kind = 'login' AND a.detail = 'Inicio de sesión'))
);
UPDATE users SET last_access_at = last_login_at
WHERE last_login_at IS NOT NULL AND (last_access_at IS NULL OR last_access_at < last_login_at);

UPDATE users SET previous_access_at = (
  SELECT MAX(v.prev) FROM (
    SELECT a.user_id, a.created_at, LAG(a.created_at) OVER (PARTITION BY a.user_id ORDER BY a.created_at) AS prev
    FROM activity_log a
    WHERE a.kind = 'view' OR (a.kind = 'login' AND a.detail = 'Inicio de sesión')
  ) v
  WHERE v.user_id = users.id AND (julianday(v.created_at) - julianday(v.prev)) * 1440 > 30
);
UPDATE users SET previous_access_at = previous_login_at
WHERE previous_access_at IS NULL AND previous_login_at < last_access_at;
