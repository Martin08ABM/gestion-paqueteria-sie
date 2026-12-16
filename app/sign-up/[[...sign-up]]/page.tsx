import { Suspense } from "react";
import SignUpForm from "../sign-up-form";

export default function SignUpPage() {
  return <main className="login-page"><Suspense fallback={<div className="login-card">Cargando registro…</div>}><SignUpForm /></Suspense></main>;
}
