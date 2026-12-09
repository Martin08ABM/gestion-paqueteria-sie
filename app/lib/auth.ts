import { createNeonAuth } from "@neon/auth/next/server";
import { neon } from "@neondatabase/serverless";

export function auth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret || secret.length < 32) throw new Error("Auth no configurado");
  return createNeonAuth({ baseUrl, cookies: { secret, sessionDataTtl: 60 } });
}
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Base de datos no configurada");
  return neon(process.env.DATABASE_URL);
}
export async function authorizedUser() {
  try {
    const { data } = await auth().getSession();
    const user = data?.user;
    if (!user?.id) return null;
    const sql = database();
    const rows = await sql`SELECT role FROM app_users WHERE user_id = ${user.id} AND active = true`;
    if (rows[0]?.role !== "admin" && rows[0]?.role !== "companion") return null;
    return { ...user, role: rows[0].role as "admin" | "companion" };
  } catch { return null; }
}
