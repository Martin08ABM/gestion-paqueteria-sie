import * as oidc from "openid-client";
import { zohoRuntimeConfig } from "./zoho-hosted-config.mjs";

export function runtimeConfig() {
  try { return zohoRuntimeConfig(process.env); } catch { return null; }
}
export const transactionCookies = {
  state: "zoho_poc_state",
  nonce: "zoho_poc_nonce",
  verifier: "zoho_poc_verifier",
} as const;

export function pocEnabled(request: Request) {
  const config = runtimeConfig();
  if (!config) return false;
  if (config.hosted) return (request.headers.get("x-forwarded-host") || request.headers.get("host")) === new URL(config.origin).host;
  return new URL(request.url).origin === config.origin;
}

let cached: { id: string; secret: string; expiresAt: number; promise: Promise<oidc.Configuration> } | undefined;
const discoveryTtlMs = 5 * 60 * 1000;

export async function zohoConfiguration() {
  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET } = process.env;
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET) throw new Error("Credenciales no configuradas");
  if (cached && cached.id === ZOHO_CLIENT_ID && cached.secret === ZOHO_CLIENT_SECRET && cached.expiresAt > Date.now()) return cached.promise;
  const entry = { id: ZOHO_CLIENT_ID, secret: ZOHO_CLIENT_SECRET, expiresAt: Date.now() + discoveryTtlMs,
    promise: oidc.discovery(new URL("https://accounts.zoho.com"), ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, undefined, {
    execute: [oidc.enableNonRepudiationChecks],
  }) };
  cached = entry;
  try { return await entry.promise; }
  catch (error) { if (cached === entry) cached = undefined; throw error; }
}

export function transactionCookieOptions() { return {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: runtimeConfig()?.secureCookies ?? true,
  path: "/api/auth/zoho",
  maxAge: 300,
}; }
