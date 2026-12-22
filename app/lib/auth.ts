import { cookies } from "next/headers";
import { testLinkDatabase } from "./zoho-link-test";
import { verifyZohoTestSession } from "./zoho-test-session.mjs";
import { resolveZohoOidcIdentity } from "./zoho-oidc-identity.mjs";
import { runtimeConfig } from "./zoho-login-poc";

export type AppRole = "owner" | "superadmin" | "admin";
export type AppUser = { id: string; role: AppRole | null };

// Mientras no exista una configuración de producción aprobada, falla cerrado.
export function database() {
  return testLinkDatabase();
}

export async function authenticatedUser(): Promise<AppUser | null> {
  try {
    if (!runtimeConfig() || process.env.ZOHO_USE_TEST_LOGIN !== "1" || process.env.ZOHO_SESSION_TEST !== "1" || !process.env.ZOHO_CLIENT_ID) return null;
    const token = (await cookies()).get("zoho_test_session")?.value;
    if (!token) return null;
    const session = await verifyZohoTestSession(token, process.env.ZOHO_TEST_SESSION_SECRET);
    if (!session) return null;
    const sql = database();
    const user = await resolveZohoOidcIdentity(sql, { issuer: "https://accounts.zoho.com", clientId: process.env.ZOHO_CLIENT_ID, subject: session.subject });
    if (!user) return null;
    const active = await sql`SELECT 1 FROM app_auth_sessions WHERE session_id = ${session.sessionId}::uuid AND app_user_id = ${user.id} AND expires_at > now()`;
    return active.length ? user : null;
  } catch { return null; }
}

export async function authorizedUser(): Promise<(AppUser & { role: AppRole }) | null> {
  const user = await authenticatedUser();
  return user?.role ? user as AppUser & { role: AppRole } : null;
}

export async function userNames(userIds: Array<string | null | undefined>) {
  const ids = [...new Set(userIds.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 200))];
  const names = new Map<string, string>();
  if (!ids.length) return names;
  try {
    const rows = await database()`SELECT user_id, display_name FROM app_user_profiles WHERE user_id = ANY(${ids}::text[])`;
    for (const row of rows) if (typeof row.user_id === "string" && typeof row.display_name === "string") names.set(row.user_id, row.display_name);
  } catch { /* No mostrar datos de otra fuente si los perfiles no están disponibles. */ }
  return names;
}
