-- Distinguish the fixed owner from delegated superadmins.
-- Only the owner can promote or demote superadmins, and the owner cannot be modified.
BEGIN;
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK (role IN ('owner', 'superadmin', 'admin'));
UPDATE app_users SET role = 'owner', active = true, updated_at = now()
WHERE user_id = 'user_3NEgHx62tH3frRg5ikzSbFtycXU';

CREATE OR REPLACE FUNCTION manage_app_user(actor_id text, target_id text, new_role text, new_active boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
DECLARE actor_role text;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  SELECT role INTO actor_role FROM app_users WHERE user_id = actor_id AND active = true;
  IF actor_role IS NULL OR actor_role NOT IN ('admin', 'superadmin', 'owner') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200
    OR new_role NOT IN ('admin', 'superadmin') OR new_active IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  SELECT * INTO previous FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF previous.role = 'owner' THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF actor_role = 'admin' AND (previous.user_id IS NOT NULL OR new_role <> 'admin' OR NOT new_active) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF actor_role = 'superadmin' AND (previous.role IS NOT NULL AND previous.role <> 'admin' OR new_role <> 'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  INSERT INTO app_users (user_id, role, active) VALUES (target_id, new_role, new_active)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, active = EXCLUDED.active, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION delete_app_user(actor_id text, target_id text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
DECLARE actor_role text;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  SELECT role INTO actor_role FROM app_users WHERE user_id = actor_id AND active = true;
  IF actor_role IS NULL OR actor_role NOT IN ('superadmin', 'owner') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'invalid_user'; END IF;
  SELECT * INTO previous FROM app_users WHERE user_id = target_id FOR UPDATE;
  IF previous.role = 'owner' OR (previous.role = 'superadmin' AND actor_role <> 'owner') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF FOUND AND previous.role IN ('admin', 'superadmin') AND previous.active
    AND (SELECT count(*) FROM app_users WHERE role IN ('owner', 'superadmin', 'admin') AND active = true) <= 1 THEN RAISE EXCEPTION 'last_admin'; END IF;
  DELETE FROM app_users WHERE user_id = target_id;
END;
$$;
COMMIT;
