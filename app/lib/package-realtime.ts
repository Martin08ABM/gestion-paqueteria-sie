import "server-only";
import { createRealtime, rawSql } from "@neon/realtime/server";

type PackageSignal = { id: string };

let realtime: ReturnType<typeof createRealtime> | undefined;

function getRealtime() {
  const secret = process.env.NEON_REALTIME_SECRET;
  const databaseUrl = process.env.DATABASE_URL;
  if (!secret || !databaseUrl) throw new Error("Neon Realtime no está configurado.");

  if (!realtime) {
    const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
    if (!databaseName) throw new Error("No se pudo determinar la base de datos de Neon.");
    realtime = createRealtime({ secret, db: databaseName });
  }
  return realtime;
}

export function sealPackagesQuery(userId: string) {
  const query = rawSql<PackageSignal>(
    `SELECT p.id
     FROM packages AS p
     WHERE EXISTS (
       SELECT 1 FROM app_users AS u
       WHERE u.user_id = $1 AND u.active = true AND u.role IN ('owner', 'superadmin', 'admin')
     )
     ORDER BY p.created_at DESC, p.id DESC`,
    [userId],
  );

  return getRealtime().seal({ query });
}
