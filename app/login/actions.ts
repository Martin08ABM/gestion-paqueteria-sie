"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "../lib/auth";

function safeAuthErrorDetails(value: unknown) {
  const safeMessage = (candidate: unknown) => typeof candidate === "string"
    ? candidate.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]").replace(/https?:\/\/\S+/gi, "[url]").slice(0, 180)
    : "unknown";
  let authTarget = "invalid-or-missing";
  try {
    const url = new URL(process.env.NEON_AUTH_BASE_URL || "");
    authTarget = `${url.host}${url.pathname}`;
  } catch { /* No registrar el valor original de la variable. */ }
  if (!value || typeof value !== "object") return { code: "unknown", upstreamCode: "unknown", status: null, message: "unknown", upstreamMessage: "unknown", authTarget };
  const error = value as Record<string, unknown>;
  const upstream = error.error && typeof error.error === "object" ? error.error as Record<string, unknown> : {};
  const safeCode = (candidate: unknown) => typeof candidate === "string" && /^[a-zA-Z0-9_.-]{1,80}$/.test(candidate) ? candidate : "unknown";
  const status = typeof error.status === "number" ? error.status : typeof upstream.status === "number" ? upstream.status : null;
  return { code: safeCode(error.code), upstreamCode: safeCode(upstream.code), status, message: safeMessage(error.message), upstreamMessage: safeMessage(upstream.message), authTarget };
}

export async function signIn(_previous: string, form: FormData): Promise<string> {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) return "Introduce tu correo y contraseña.";
  try {
    const result = await auth().signIn.email({ email: email.trim(), password });
    if (result.error) {
      console.error("Neon Auth sign-in rejected.", safeAuthErrorDetails(result.error));
      return "No se ha podido iniciar sesión. Comprueba tus credenciales.";
    }
  } catch (error) {
    console.error("Neon Auth sign-in request could not be completed.", safeAuthErrorDetails(error));
    return "No se ha podido conectar con el servicio de acceso.";
  }
  redirect("/");
}
export async function signOut() {
  await auth().signOut();
  redirect("/login");
}

export async function requestPasswordReset(_previous: string, form: FormData): Promise<string> {
  const rawEmail = form.get("email");
  if (typeof rawEmail !== "string" || !rawEmail.trim() || rawEmail.length > 254) return "!Introduce un correo electrónico válido.";
  const email = rawEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "!Introduce un correo electrónico válido.";

  try {
    const requestHeaders = await headers();
    const originHeader = requestHeaders.get("origin");
    const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    if (!originHeader || !host) return "!No se ha podido iniciar la recuperación. Inténtalo desde la página de acceso.";
    const origin = new URL(originHeader);
    if ((origin.protocol !== "https:" && origin.protocol !== "http:") || origin.host !== host) {
      return "!No se ha podido iniciar la recuperación. Inténtalo de nuevo desde la aplicación.";
    }
    const redirectTo = new URL("/login/reset-password", origin.origin).toString();
    const result = await auth().requestPasswordReset({ email, redirectTo });
    if (result.error) {
      console.error("Neon Auth password-reset request failed.", safeAuthErrorDetails(result.error));
      return "!El servicio de recuperación no está disponible ahora. Contacta con el administrador de la aplicación.";
    }
    return "Si existe una cuenta con ese correo, recibirás instrucciones para restablecer la contraseña. Revisa también el correo no deseado.";
  } catch (error) {
    console.error("Neon Auth password-reset request could not be completed.", safeAuthErrorDetails(error));
    return "!El servicio de recuperación no está disponible ahora. Contacta con el administrador de la aplicación.";
  }
}

export async function resetPassword(token: string, _previous: string, form: FormData): Promise<string> {
  const newPassword = form.get("password");
  const confirmation = form.get("confirmPassword");
  if (!token || token.length > 2048) return "!El enlace no es válido. Solicita uno nuevo.";
  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) return "!La contraseña debe tener entre 8 y 128 caracteres.";
  if (newPassword !== confirmation) return "!Las contraseñas no coinciden.";
  try {
    const result = await auth().resetPassword({ newPassword, token });
    if (result.error) return "!El enlace ha caducado o ya se ha utilizado. Solicita uno nuevo.";
    return "Contraseña actualizada. Ya puedes iniciar sesión con tu nueva contraseña.";
  } catch {
    return "!No se ha podido actualizar la contraseña. Solicita un enlace nuevo o contacta con el administrador.";
  }
}
