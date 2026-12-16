import { Suspense } from "react";
import SignInForm from "../sign-in-form";

export default function SignInPage() {
  return <main className="login-page"><Suspense fallback={<div className="login-card">Cargando acceso…</div>}><SignInForm /></Suspense></main>;
}
