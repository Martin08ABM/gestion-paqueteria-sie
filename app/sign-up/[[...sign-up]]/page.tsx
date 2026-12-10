import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  return <main className="login-page"><Suspense fallback={<div className="login-card">Cargando registro…</div>}>
    <SignUp path="/sign-up" routing="path" fallbackRedirectUrl="/" />
  </Suspense></main>;
}
