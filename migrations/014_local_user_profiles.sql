-- Conserva los nombres de autores incluso si su cuenta deja de existir.
-- No modifica app_users ni los identificadores históricos de los paquetes.
BEGIN;

CREATE TABLE app_user_profiles (
  user_id text PRIMARY KEY CHECK (length(user_id) BETWEEN 1 AND 200),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 300),
  source text NOT NULL CHECK (source IN ('clerk_migration', 'zoho', 'manual')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
