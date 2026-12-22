import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { testLinkDatabase } from "../../../../lib/zoho-link-test";
import { verifyZohoTestSession } from "../../../../lib/zoho-test-session.mjs";
import { pocEnabled, runtimeConfig } from "../../../../lib/zoho-login-poc";

export async function POST(request: Request) {
  if (!pocEnabled(request) || process.env.ZOHO_USE_TEST_LOGIN !== "1") return new Response("No disponible", { status: 404 });
  if (request.headers.get("origin") !== runtimeConfig()?.origin) return new Response("Origen no permitido", { status: 403 });
  const token = (await cookies()).get("zoho_test_session")?.value;
  const session = token && await verifyZohoTestSession(token, process.env.ZOHO_TEST_SESSION_SECRET);
  if (session) {
    try { await testLinkDatabase()`DELETE FROM app_auth_sessions WHERE session_id = ${session.sessionId}::uuid`; }
    catch { return new Response("No se ha podido cerrar la sesión. Inténtalo de nuevo.", { status: 503, headers: { "Cache-Control": "no-store" } }); }
  }
  const response = NextResponse.redirect(new URL("/sign-in", runtimeConfig()!.origin), 303);
  response.cookies.set("zoho_test_session", "", { httpOnly: true, sameSite: "lax", secure: runtimeConfig()?.secureCookies ?? true, path: "/", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
