-- Conserva los paquetes eliminados para que sigan apareciendo en el historial.
ALTER TABLE packages ADD COLUMN deleted_at timestamptz;
ALTER TABLE packages ADD COLUMN deleted_by text;
ALTER TABLE packages ADD COLUMN delete_reason varchar(40);

ALTER TABLE packages ADD CONSTRAINT packages_delete_reason_check
  CHECK (delete_reason IS NULL OR delete_reason IN (
    'Duplicado',
    'Error de registro',
    'Registro de prueba',
    'Cancelación del envío',
    'Otro'
  ));

ALTER TABLE packages ADD CONSTRAINT packages_soft_delete_fields_check
  CHECK (
    (deleted_at IS NULL AND deleted_by IS NULL AND delete_reason IS NULL)
    OR (deleted_at IS NOT NULL AND deleted_by IS NOT NULL AND delete_reason IS NOT NULL)
  );

CREATE INDEX packages_deleted_created_at_idx
  ON packages (deleted_at, created_at DESC)
  WHERE deleted_at IS NOT NULL;
