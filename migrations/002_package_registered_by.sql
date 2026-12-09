-- Los paquetes existentes conservan NULL; los nuevos registran el ID de Neon Auth.
ALTER TABLE packages ADD COLUMN registered_by text;
