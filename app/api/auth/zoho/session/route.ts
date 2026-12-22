import { connection, NextRequest } from "next/server";
import { pocEnabled } from "../../../../lib/zoho-login-poc";
import { testLinkDatabase } from "../../../../lib/zoho-link-test";
import { verifyZohoTestSession } from "../../../../lib/zoho-test-session.mjs";
import { resolveZohoOidcIdentity } from "../../../../lib/zoho-oidc-identity.mjs";

export async function GET(request: NextRequest) {
  await connection();
  if (!pocEnabled(request) || process.env.ZOHO_SESSION_TEST !== "1") return new Response("No disponible", { status: 404 });
  try {
    const token = request.cookies.get("zoho_test_session")?.value;
    const clientId = process.env.ZOHO_CLIENT_ID;
    if (!token || !clientId) throw new Error("Sesión no disponible");
    const session = await verifyZohoTestSession(token, process.env.ZOHO_TEST_SESSION_SECRET);
    if (!session) throw new Error("Sesión no válida");
    const sql = testLinkDatabase();
    const user = await resolveZohoOidcIdentity(sql, { issuer: "https://accounts.zoho.com", clientId, subject: session.subject });
    if (!user) throw new Error("Acceso no autorizado");
    const rows = await sql`SELECT 1 FROM app_auth_sessions WHERE session_id = ${session.sessionId}::uuid AND app_user_id = ${user.id} AND expires_at > now()`;
    if (!rows.length) throw new Error("Sesión revocada");
    return new Response("Tu sesión de Zoho funciona y tu cuenta está autorizada en la rama de prueba. Aún no se ha cambiado el acceso principal de la aplicación.", { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("No hay una sesión de Zoho autorizada en la rama de prueba.", { status: 401, headers: { "Cache-Control": "no-store" } });
  }
}
