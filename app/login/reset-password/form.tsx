"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword } from "../actions";

export default function ResetPasswordForm({ token }: { token: string }) {
  const actionWithToken = resetPassword.bind(null, token);
  const [message, action, pending] = useActionState(actionWithToken, "");
  const failed = message.startsWith("!");
  const complete = Boolean(message) && !failed;
  return <>
    {!complete && <form action={action} className="login-form">
      <label>Nueva contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
      <label>Repite la contraseña<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
      {message && <p className="analysis-error" role="alert">{message.slice(1)}</p>}
      <button className="primary-button" disabled={pending}>{pending ? "Actualizando…" : "Guardar contraseña nueva"}</button>
    </form>}
    {complete && <p className="login-status" role="status">{message}</p>}
    <div className="login-links"><Link href="/login">Volver al inicio de sesión</Link></div>
  </>;
}
