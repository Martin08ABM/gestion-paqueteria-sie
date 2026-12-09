"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "../actions";

export default function ForgotPasswordForm() {
  const [message, action, pending] = useActionState(requestPasswordReset, "");
  const failed = message.startsWith("!");
  return <>
    <form action={action} className="login-form">
      <label>Correo electrónico<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      {message && <p className={failed ? "analysis-error" : "login-status"} role={failed ? "alert" : "status"}>{failed ? message.slice(1) : message}</p>}
      <button className="primary-button" disabled={pending}>{pending ? "Enviando…" : "Enviar enlace de recuperación"}</button>
    </form>
    <div className="login-links"><Link href="/login">Volver al inicio de sesión</Link></div>
  </>;
}
