-- Los permisos de la aplicación son independientes de las cuentas de Neon Auth.
CREATE TABLE app_users (
  user_id text PRIMARY KEY CHECK (length(trim(user_id)) BETWEEN 1 AND 200),
  role text NOT NULL CHECK (role IN ('admin', 'companion')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Todas las actualizaciones desde la aplicación pasan por esta función.
-- El bloqueo serializa los cambios de administradores y la comprobación del actor.
CREATE FUNCTION manage_app_user(actor_id text, target_id text, new_role text, new_active boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE previous app_users%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(726534119);
  IF NOT EXISTS (SELECT 1 FROM app_users WHERE user_id = actor_id AND role = 'admin' AND active) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF target_id IS NULL OR length(trim(target_id)) NOT BETWEEN 1 AND 200 OR new_role NOT IN ('admin', 'companion') OR new_active IS NULL THEN
    RAISE EXCEPTION 'invalid_user';
  END IF;
  SELECT * INTO previous FROM app_users WHERE user_id = target_id;
  IF previous.role = 'admin' AND previous.active AND (new_role <> 'admin' OR NOT new_active)
    AND (SELECT count(*) FROM app_users WHERE role = 'admin' AND active) <= 1 THEN
    RAISE EXCEPTION 'last_admin';
  END IF;
  INSERT INTO app_users (user_id, role, active) VALUES (target_id, new_role, new_active)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, active = EXCLUDED.active, updated_at = now();
END;
$$;
