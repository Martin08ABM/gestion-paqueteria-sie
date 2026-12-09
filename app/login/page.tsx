"use client";
import { useActionState } from "react";
import Link from "next/link";
import { signIn } from "./actions";

export default function Login() {
  const [error, action, pending] = useActionState(signIn, "");
  return <main className="login-page"><div className="login-card"><h1>Acceso a SIE Paquetes</h1><p>Inicia sesión con una cuenta autorizada.</p><form action={action} className="login-form"><label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label><label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="analysis-error" role="alert">{error}</p>}<button className="primary-button" disabled={pending}>{pending ? "Accediendo…" : "Iniciar sesión"}</button></form><div className="login-links"><Link href="/login/forgot-password">¿Has olvidado tu contraseña?</Link></div></div></main>;
}
