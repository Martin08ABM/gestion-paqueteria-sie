"use client";

import { useState, type FormEvent } from "react";
import { useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SignUpForm() {
  const { signUp, fetchStatus } = useSignUp();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signUp) return;
    setErrorMessage("");

    const result = await signUp.password({ username: username.trim(), password });
    if (result.error) {
      setErrorMessage(result.error.longMessage || result.error.message || "No se ha podido crear la cuenta. Comprueba los datos.");
      return;
    }

    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) {
            setErrorMessage("La cuenta se ha creado, pero necesita completar un paso adicional. Contacta con el administrador.");
            return;
          }
          const url = decorateUrl("/");
          if (url.startsWith("http")) window.location.assign(url);
          else router.push(url);
        },
      });
      return;
    }

    setErrorMessage("No se ha podido completar el registro con los requisitos actuales de la cuenta.");
  }

  return <section className="login-card" aria-labelledby="sign-up-title">
    <h1 id="sign-up-title">Crea tu cuenta</h1>
    <p>Elige un usuario y una contraseña para continuar.</p>
    <form className="login-form" onSubmit={submit}>
      <label>Nombre de usuario<input autoComplete="username" name="username" required minLength={4} value={username} onChange={event => setUsername(event.target.value)} /></label>
      <label>Contraseña<input autoComplete="new-password" name="password" type="password" required minLength={8} value={password} onChange={event => setPassword(event.target.value)} /></label>
      <div id="clerk-captcha" />
      {errorMessage && <p className="login-status login-error" role="alert">{errorMessage}</p>}
      <button className="primary-button" type="submit" disabled={fetchStatus === "fetching" || !signUp}>{fetchStatus === "fetching" ? "Creando cuenta…" : "Crear cuenta"}</button>
    </form>
    <p className="login-links"><span>Un administrador tendrá que aprobar tu acceso antes de que puedas ver los paquetes.</span><br/><span>¿Ya tienes cuenta? <Link href="/sign-in">Iniciar sesión</Link></span></p>
  </section>;
}
