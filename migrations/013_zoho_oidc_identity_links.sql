-- Asociaciones explícitas para Zoho Accounts OIDC. No aplica cambios por sí sola.
-- Conservar app_users.user_id mantiene las referencias del historial y Realtime.
-- Probar en una rama aislada y autorizar por separado antes de aplicarla.
BEGIN;

CREATE TABLE zoho_oidc_identity_links (
  issuer text NOT NULL CHECK (issuer IN ('https://accounts.zoho.com', 'https://accounts.zoho.eu')),
  client_id text NOT NULL CHECK (length(client_id) BETWEEN 1 AND 200),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 255),
  app_user_id text NOT NULL REFERENCES app_users(user_id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (issuer, client_id, subject),
  UNIQUE (issuer, client_id, app_user_id)
);

COMMIT;
