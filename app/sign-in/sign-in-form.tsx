"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth, useSignIn } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SignInForm() {
  const { signIn, fetchStatus } = useSignIn();
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isLoaded && isSignedIn) router.replace("/");
  }, [isLoaded, isSignedIn, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSignedIn) {
      router.replace("/");
      return;
    }
    if (!signIn) return;
    setErrorMessage("");

    const result = await signIn.password({ identifier: username.trim(), password });
    if (result.error) {
      setErrorMessage(result.error.longMessage || result.error.message || "No se ha podido iniciar sesión. Comprueba tus datos.");
      return;
    }

    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) {
            setErrorMessage("Tu cuenta necesita completar un paso adicional. Contacta con el administrador.");
            return;
          }
          const url = decorateUrl("/");
          if (url.startsWith("http")) window.location.assign(url);
          else router.push(url);
        },
      });
      return;
    }

    setErrorMessage("No se ha podido completar el acceso. Contacta con el administrador.");
  }

  if (isLoaded && isSignedIn) {
    return <section className="login-card" role="status">Sesión activa. Abriendo la aplicación…</section>;
  }

  return <section className="login-card" aria-labelledby="sign-in-title">
    <h1 id="sign-in-title">Acceso a SIE Paquetes</h1>
    <p>Inicia sesión con tu usuario y contraseña.</p>
    <form className="login-form" onSubmit={submit}>
      <label>Nombre de usuario<input autoComplete="username" name="username" required value={username} onChange={event => setUsername(event.target.value)} /></label>
      <label>Contraseña<input autoComplete="current-password" name="password" type="password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
      {errorMessage && <p className="login-status login-error" role="alert">{errorMessage}</p>}
      <button className="primary-button" type="submit" disabled={fetchStatus === "fetching" || !signIn}>{fetchStatus === "fetching" ? "Iniciando sesión…" : "Iniciar sesión"}</button>
    </form>
    <p className="login-links"><span>¿Has olvidado tu contraseña? Contacta con el administrador.</span><br/><span>¿No tienes cuenta? <Link href="/sign-up">Crear cuenta</Link></span></p>
  </section>;
}
