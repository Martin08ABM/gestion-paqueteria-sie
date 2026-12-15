-- Introduce a dedicated owner role. Existing admins keep package deletion and approvals.
BEGIN;
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK (role IN ('superadmin', 'admin', 'companion'));

CREATE OR REPLACE FUNCTION manage_app_user(actor_id text, target_id text, new_role text, new_active boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
DECLARE actor_role text;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  SELECT role INTO actor_role FROM app_users WHERE user_id = actor_id AND active = true;
  IF actor_role IS NULL OR actor_role NOT IN ('admin', 'superadmin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200 OR new_role NOT IN ('admin', 'companion') OR new_active IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  SELECT * INTO previous FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF actor_role = 'admin' AND (previous.user_id IS NOT NULL OR new_role <> 'companion' OR NOT new_active) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF previous.role = 'superadmin' AND (new_role <> 'superadmin' OR NOT new_active) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF previous.role = 'admin' AND previous.active AND (new_role <> 'admin' OR NOT new_active)
    AND (SELECT count(*) FROM app_users WHERE role = 'admin' AND active) <= 1 THEN RAISE EXCEPTION 'last_admin'; END IF;
  INSERT INTO app_users (user_id, role, active) VALUES (target_id, new_role, new_active)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, active = EXCLUDED.active, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION delete_app_user(actor_id text, target_id text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE user_id = actor_id AND role = 'superadmin' AND active = true) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'invalid_user'; END IF;
  SELECT * INTO previous FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF FOUND AND previous.role = 'superadmin' THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF FOUND AND previous.role = 'admin' AND previous.active AND (SELECT count(*) FROM app_users WHERE role = 'admin' AND active = true) <= 1 THEN RAISE EXCEPTION 'last_admin'; END IF;
  DELETE FROM app_users WHERE user_id = target_id;
END;
$$;

INSERT INTO app_users (user_id, role, active)
VALUES ('user_3NEgHx62tH3frRg5ikzSbFtycXU', 'superadmin', true)
ON CONFLICT (user_id) DO UPDATE SET role = 'superadmin', active = true, updated_at = now();
COMMIT;
