import * as oidc from "openid-client";
import { randomUUID } from "node:crypto";
import { connection, NextRequest, NextResponse } from "next/server";
import { pocEnabled, runtimeConfig, transactionCookieOptions, transactionCookies, zohoConfiguration } from "../../../../lib/zoho-login-poc";
import { testLinkDatabase } from "../../../../lib/zoho-link-test";
import { resolveZohoOidcIdentity } from "../../../../lib/zoho-oidc-identity.mjs";
import { createZohoTestSession } from "../../../../lib/zoho-test-session.mjs";

export async function GET(request: NextRequest) {
  await connection();
  if (!pocEnabled(request)) return new Response("No disponible", { status: 404 });
  let success = false;
  let sessionToken: string | null = null;
  try {
    const state = request.cookies.get(transactionCookies.state)?.value;
    const nonce = request.cookies.get(transactionCookies.nonce)?.value;
    const verifier = request.cookies.get(transactionCookies.verifier)?.value;
    if (!state || !nonce || !verifier) throw new Error("Transacción ausente o caducada");
    const config = await zohoConfiguration();
    const callbackUrl = new URL(runtimeConfig()!.redirectUri);
    callbackUrl.search = new URL(request.url).search;
    const tokens = await oidc.authorizationCodeGrant(config, callbackUrl, {
      expectedState: state,
      expectedNonce: nonce,
      pkceCodeVerifier: verifier,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    success = typeof claims?.sub === "string" && claims.sub.length > 0;
    if (success && process.env.ZOHO_SESSION_TEST === "1") {
      const clientId = process.env.ZOHO_CLIENT_ID;
      if (!clientId || !claims?.sub || claims.iss !== "https://accounts.zoho.com") throw new Error("Identidad no válida");
      const user = await resolveZohoOidcIdentity(testLinkDatabase(), { issuer: claims.iss, clientId, subject: claims.sub });
      if (!user) throw new Error("Cuenta no autorizada");
      const sessionId = randomUUID();
      sessionToken = await createZohoTestSession(claims.sub, process.env.ZOHO_TEST_SESSION_SECRET, sessionId);
      await testLinkDatabase()`INSERT INTO app_auth_sessions (session_id, app_user_id, expires_at)
        VALUES (${sessionId}::uuid, ${user.id}, now() + interval '30 minutes')`;
    }
  } catch {
    success = false;
    sessionToken = null;
    // No registrar códigos, tokens, datos personales ni mensajes del proveedor.
  }
  const response = sessionToken ? NextResponse.redirect(new URL(process.env.ZOHO_USE_TEST_LOGIN === "1" ? "/" : "/api/auth/zoho/session", runtimeConfig()!.origin), 303) : new NextResponse(success
    ? "Zoho ha confirmado tu identidad. Esta es solo una prueba: todavía no has iniciado sesión en la aplicación."
    : "No se ha podido validar el acceso de Zoho. Vuelve a empezar la prueba o consulta al administrador.", {
    status: success ? 200 : 400,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8", "Referrer-Policy": "no-referrer" },
  });
  if (sessionToken) response.cookies.set("zoho_test_session", sessionToken, { httpOnly: true, sameSite: "lax", secure: runtimeConfig()?.secureCookies ?? true, path: "/", maxAge: 1800 });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  for (const name of Object.values(transactionCookies)) response.cookies.set(name, "", { ...transactionCookieOptions(), maxAge: 0 });
  return response;
}
