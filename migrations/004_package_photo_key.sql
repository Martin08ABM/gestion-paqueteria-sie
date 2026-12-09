-- Aplicar una sola vez en la misma base que contiene packages.
-- NULL mantiene compatibles los paquetes previos y los registros sin foto.
ALTER TABLE packages ADD COLUMN photo_key text;
ALTER TABLE packages ADD CONSTRAINT packages_photo_key_length_check
  CHECK (photo_key IS NULL OR length(photo_key) <= 300);
