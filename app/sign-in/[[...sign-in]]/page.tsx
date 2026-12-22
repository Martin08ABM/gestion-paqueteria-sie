import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { runtimeConfig } from "../../lib/zoho-login-poc";
async function SignInContent() {
  await connection();
  if (!runtimeConfig() || process.env.ZOHO_USE_TEST_LOGIN !== "1") notFound();
  return <main className="login-page"><div className="login-card"><h1>Acceso con Zoho</h1><p>Accede con tu cuenta autorizada.</p><a className="primary-button" href="/api/auth/zoho/start">Entrar con Zoho</a></div></main>;
}

export default function SignInPage() {
  return <Suspense fallback={<main className="login-page">Cargando acceso…</main>}><SignInContent /></Suspense>;
}
