import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authenticatedUser, userNames } from "./lib/auth";
import Dashboard from "./dashboard";

async function ProtectedHome() {
  await connection();
  const user = await authenticatedUser();
  if (!user || !user.role) redirect("/sign-in");
  const names = await userNames([user.id]);
  const name = names.get(user.id) || "Usuario";
  return <><div role="status" style={{padding: "8px", textAlign: "center", background: "#fff3cd", color: "#332701"}}>Entorno aislado de Zoho: datos en la rama de prueba. Fotos nuevas, análisis y Realtime aún no disponibles.</div><Dashboard userId={user.id} isAdmin={true} receivedBy={name} profileName={name} profileEmail="" zohoTest /></>;
}

export default function Home() {
  return <Suspense fallback={<main className="login-page">Comprobando acceso…</main>}><ProtectedHome /></Suspense>;
}
