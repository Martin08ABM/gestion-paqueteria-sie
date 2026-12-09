import Link from "next/link";
import { Suspense } from "react";
import ResetPasswordForm from "./form";

type Props = { searchParams: Promise<{ token?: string | string[]; error?: string | string[] }> };

async function ResetPasswordContent({ searchParams }: Props) {
  const params = await searchParams;
  const token = typeof params.token === "string" && params.token.length <= 2048 ? params.token : "";
  const invalidLink = !token || typeof params.error === "string";
  return <main className="login-page"><div className="login-card"><h1>Establecer contraseña nueva</h1>{invalidLink ? <><p className="analysis-error" role="alert">El enlace no es válido, ha caducado o ya se ha utilizado.</p><div className="login-links"><Link href="/login/forgot-password">Solicitar otro enlace</Link></div></> : <><p>Elige una contraseña nueva para tu cuenta.</p><ResetPasswordForm token={token} /></>}</div></main>;
}

export default function ResetPasswordPage(props: Props) {
  return <Suspense fallback={<main className="login-page"><div className="login-card"><h1>Establecer contraseña nueva</h1><p>Comprobando el enlace…</p></div></main>}><ResetPasswordContent {...props} /></Suspense>;
}
