-- Sesiones revocables; la identidad y los permisos se verifican en cada petición.
BEGIN;

CREATE TABLE app_auth_sessions (
  session_id uuid PRIMARY KEY,
  app_user_id text NOT NULL REFERENCES app_users(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX app_auth_sessions_user_id_idx ON app_auth_sessions(app_user_id);

COMMIT;
