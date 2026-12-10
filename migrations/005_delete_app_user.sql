-- Elimina la autorización de una cuenta sin permitir quitar al último admin activo.
-- La cuenta de Clerk se elimina después desde la API de la aplicación.
CREATE FUNCTION delete_app_user(actor_id text, target_id text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);

  IF NOT EXISTS (
    SELECT 1 FROM app_users
    WHERE user_id = actor_id AND role = 'admin' AND active = true
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'invalid_user';
  END IF;

  SELECT * INTO previous FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF FOUND AND previous.role = 'admin' AND previous.active
    AND (SELECT count(*) FROM app_users WHERE role = 'admin' AND active = true) <= 1 THEN
    RAISE EXCEPTION 'last_admin';
  END IF;

  DELETE FROM app_users WHERE user_id = target_id;
END;
$$;
