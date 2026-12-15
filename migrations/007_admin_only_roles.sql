-- Remove the companion role. All approved accounts are administrators.
BEGIN;
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
UPDATE app_users SET role = 'admin', updated_at = now() WHERE role = 'companion';
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK (role IN ('superadmin', 'admin'));

CREATE OR REPLACE FUNCTION manage_app_user(actor_id text, target_id text, new_role text, new_active boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
DECLARE actor_role text;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  SELECT role INTO actor_role FROM app_users WHERE user_id = actor_id AND active = true;
  IF actor_role IS NULL OR actor_role NOT IN ('admin', 'superadmin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200 OR new_role <> 'admin' OR new_active IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  SELECT * INTO previous FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF actor_role = 'admin' AND (previous.user_id IS NOT NULL OR NOT new_active) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF previous.role = 'superadmin' AND (new_role <> 'superadmin' OR NOT new_active) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  INSERT INTO app_users (user_id, role, active) VALUES (target_id, new_role, new_active)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, active = EXCLUDED.active, updated_at = now();
END;
$$;
COMMIT;
