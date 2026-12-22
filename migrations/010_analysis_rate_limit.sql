-- Una fila por identidad: la cuota se comparte entre ambos endpoints e instancias.
CREATE TABLE analysis_rate_limits (
  user_id text PRIMARY KEY CHECK (length(trim(user_id)) BETWEEN 1 AND 200),
  request_count integer NOT NULL CHECK (request_count BETWEEN 1 AND 5),
  reset_at timestamptz NOT NULL
);
