import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SignOutButton } from "@clerk/nextjs";
import { currentUser } from "@clerk/nextjs/server";
import { authenticatedUser } from "./lib/auth";
import Dashboard from "./dashboard";

async function ProtectedHome() {
  await connection();
  const user = await authenticatedUser();
  if (!user) redirect("/sign-in");
  if (!user.role) return <main className="login-page"><div className="login-card"><h1>Cuenta pendiente de aprobación</h1><p>Tu cuenta se ha creado. Un administrador debe aprobarla antes de que puedas acceder a SIE Paquetes.</p><SignOutButton redirectUrl="/sign-in"><button className="primary-button">Cerrar sesión</button></SignOutButton></div></main>;
  const profile = await currentUser();
  const email = profile?.primaryEmailAddress?.emailAddress || "";
  const name = profile?.fullName?.trim() || profile?.username?.trim() || email || "Usuario";
  return <Dashboard userId={user.id} isAdmin={user.role === "admin" || user.role === "superadmin" || user.role === "owner"} receivedBy={name} profileName={name} profileEmail={email} />;
}

export default function Home() {
  return <Suspense fallback={<main className="login-page">Comprobando acceso…</main>}><ProtectedHome /></Suspense>;
}
