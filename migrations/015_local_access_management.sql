-- Gestión local y uniforme: nunca modifica ni elimina cuentas corporativas.
BEGIN;

CREATE FUNCTION set_app_user_active(actor_id text, target_id text, new_active boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE target_active boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE user_id = actor_id AND role = 'admin' AND active = true) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF target_id IS NULL OR new_active IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  SELECT active INTO target_active FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'user_not_found'; END IF;
  IF target_active AND NOT new_active AND (SELECT count(*) FROM app_users WHERE role = 'admin' AND active = true) <= 1 THEN
    RAISE EXCEPTION 'last_admin';
  END IF;
  UPDATE app_users SET active = new_active, updated_at = now() WHERE user_id = target_id;
END;
$$;

COMMIT;
