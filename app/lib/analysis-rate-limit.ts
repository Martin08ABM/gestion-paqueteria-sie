import { database } from "./auth";

// El UPSERT bloquea la fila por usuario y decide e incrementa en una sola sentencia.
export async function consumeAnalysisQuota(userId: string): Promise<boolean> {
  const sql = database();
  const rows = await sql`
    INSERT INTO analysis_rate_limits AS limits (user_id, request_count, reset_at)
    VALUES (${userId}, 1, clock_timestamp() + interval '1 minute')
    ON CONFLICT (user_id) DO UPDATE SET
      request_count = CASE WHEN limits.reset_at <= clock_timestamp() THEN 1 ELSE limits.request_count + 1 END,
      reset_at = CASE WHEN limits.reset_at <= clock_timestamp() THEN clock_timestamp() + interval '1 minute' ELSE limits.reset_at END
    WHERE limits.reset_at <= clock_timestamp() OR limits.request_count < 5
    RETURNING user_id
  `;
  return rows.length === 1;
}

export async function analysisQuotaError(userId: string): Promise<Response | null> {
  try {
    if (await consumeAnalysisQuota(userId)) return null;
    return Response.json({ error: "Has alcanzado el límite de análisis. Inténtalo dentro de un minuto." }, { status: 429 });
  } catch (cause) {
    console.error("Analysis rate limit unavailable.", { name: cause instanceof Error ? cause.name : "UnknownError" });
    return Response.json({ error: "No se puede comprobar el límite de análisis. Inténtalo más tarde." }, { status: 503 });
  }
}
