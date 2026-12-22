-- Unifica los roles sin activar cuentas desactivadas ni alterar el historial.
-- Antes de aplicar, guardar una copia verificable de app_users para poder
-- restaurar los roles anteriores. Esta migración no está aplicada por añadirla.
BEGIN;

-- Usa el mismo bloqueo que las funciones de gestión de usuarios.
SELECT pg_advisory_xact_lock(726534119);

UPDATE app_users
SET role = 'admin', updated_at = now()
WHERE role <> 'admin';

ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK (role = 'admin');

COMMIT;
