-- Ejecutar solo en una rama de pruebas después de la migración 012.
-- Todo ocurre dentro de un único bloque; cualquier fallo revierte sus cambios.
DO $$
DECLARE
  test_user_id text := '__catalyst_test_' || replace(gen_random_uuid()::text, '-', '');
  another_user_id text := '__catalyst_test_' || replace(gen_random_uuid()::text, '-', '');
  matched integer;
BEGIN
  INSERT INTO app_users (user_id, role, active)
  VALUES (test_user_id, 'admin', true), (another_user_id, 'admin', false);

  INSERT INTO catalyst_identity_links (project_id, environment, catalyst_user_id, app_user_id)
  VALUES ('987654321', 'Development', '123456789', test_user_id),
         ('987654321', 'Production', '123456789', another_user_id);

  SELECT count(*) INTO matched FROM catalyst_identity_links AS link
  JOIN app_users AS u ON u.user_id = link.app_user_id
  WHERE link.project_id = '987654321' AND link.environment = 'Development'
    AND link.catalyst_user_id = '123456789' AND u.active = true;
  IF matched <> 1 THEN RAISE EXCEPTION 'active identity lookup failed'; END IF;

  SELECT count(*) INTO matched FROM catalyst_identity_links AS link
  JOIN app_users AS u ON u.user_id = link.app_user_id
  WHERE link.project_id = '987654321' AND link.environment = 'Production'
    AND link.catalyst_user_id = '123456789' AND u.active = true;
  IF matched <> 0 THEN RAISE EXCEPTION 'inactive user was authorized'; END IF;

  BEGIN
    INSERT INTO catalyst_identity_links (project_id, environment, catalyst_user_id, app_user_id)
    VALUES ('987654321', 'Development', '123456789', another_user_id);
    RAISE EXCEPTION 'duplicate identity was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO catalyst_identity_links (project_id, environment, catalyst_user_id, app_user_id)
    VALUES ('987654321', 'Development', '987654321', test_user_id);
    RAISE EXCEPTION 'duplicate user link was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  DELETE FROM app_users WHERE user_id IN (test_user_id, another_user_id);
  IF EXISTS (SELECT 1 FROM catalyst_identity_links WHERE app_user_id IN (test_user_id, another_user_id)) THEN
    RAISE EXCEPTION 'test links were not removed';
  END IF;
END $$;
