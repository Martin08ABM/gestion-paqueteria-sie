import * as oidc from "openid-client";
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { pocEnabled, runtimeConfig, transactionCookieOptions, transactionCookies, zohoConfiguration } from "../../../../lib/zoho-login-poc";

export async function GET(request: Request) {
  await connection();
  if (!pocEnabled(request)) return new Response("No disponible", { status: 404 });
  try {
    const config = await zohoConfiguration();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const verifier = oidc.randomPKCECodeVerifier();
    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri: runtimeConfig()!.redirectUri,
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
    });
    const response = NextResponse.redirect(url);
    response.cookies.set(transactionCookies.state, state, transactionCookieOptions());
    response.cookies.set(transactionCookies.nonce, nonce, transactionCookieOptions());
    response.cookies.set(transactionCookies.verifier, verifier, transactionCookieOptions());
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return new Response("No se ha podido iniciar la prueba de Zoho.", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
