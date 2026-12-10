import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return <main className="login-page"><Suspense fallback={<div className="login-card">Cargando acceso…</div>}>
    <SignIn path="/sign-in" routing="path" fallbackRedirectUrl="/" />
  </Suspense></main>;
}
