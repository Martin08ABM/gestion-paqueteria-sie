-- Aplicar una sola vez a la base elegida, dentro de una transacción.
CREATE TABLE packages (
  id uuid PRIMARY KEY,
  carrier varchar(200) NOT NULL CHECK (length(trim(carrier)) > 0),
  sender varchar(200) NOT NULL CHECK (length(trim(sender)) > 0),
  tracking varchar(200) NOT NULL CHECK (length(trim(tracking)) > 0),
  type varchar(20) NOT NULL DEFAULT '' CHECK (type IN ('', 'Caja', 'Sobre', 'Palé', 'Otro')),
  category varchar(20) NOT NULL DEFAULT '' CHECK (category IN ('', 'SWAP', 'Reparación', 'Pedido', 'Devolución', 'Otra')),
  reference varchar(200) NOT NULL DEFAULT '',
  recipient varchar(200) NOT NULL DEFAULT '',
  notes varchar(2000) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX packages_created_at_idx ON packages (created_at DESC, id DESC);
