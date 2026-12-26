-- Permisos por persona que define Sergio en Administración → Permisos.
-- {"modules": {"cash": false, ...}, "caps": {"canManageReservations": true, ...}}
-- Lo que no aparece usa el valor de su rol. La cuenta de Sergio no se restringe.
ALTER TABLE users ADD COLUMN permissions_json TEXT NOT NULL DEFAULT '{}';
