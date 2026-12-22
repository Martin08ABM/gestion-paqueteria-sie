-- Asociaciones explícitas: no crea enlaces automáticamente ni cambia roles.
-- Ejecutar solo después de comprobar el entorno y contar con copia de seguridad.
CREATE TABLE catalyst_identity_links (
  project_id text NOT NULL CHECK (project_id ~ '^[0-9]+$'),
  environment text NOT NULL CHECK (environment IN ('Development', 'Production')),
  catalyst_user_id text NOT NULL CHECK (catalyst_user_id ~ '^[0-9]+$'),
  app_user_id text NOT NULL REFERENCES app_users(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, environment, catalyst_user_id),
  UNIQUE (project_id, environment, app_user_id)
);
