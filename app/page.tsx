import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authorizedUser } from "./lib/auth";
import { signOut } from "./login/actions";
import Dashboard from "./dashboard";

async function ProtectedHome() {
  await connection();
  const user = await authorizedUser();
  if (!user) redirect("/login");
  const receivedBy = user.name?.trim() || user.email?.trim() || "Usuario";
  return <><div className="session-bar"><span>Sesión iniciada</span>{user.role === "admin" && <a className="text-button" href="/admin">Administración</a>}<form action={signOut}><button className="text-button">Cerrar sesión</button></form></div><Dashboard isAdmin={user.role === "admin"} receivedBy={receivedBy} /></>;
}

export default function Home() {
  return <Suspense fallback={<main className="login-page">Comprobando acceso…</main>}><ProtectedHome /></Suspense>;
}
