import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { authorizedUser } from "../lib/auth";
import AdminPanel from "./panel";
async function ProtectedAdmin() {
  await connection();
  const user = await authorizedUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");
  return <AdminPanel />;
}
export default function Admin() { return <Suspense fallback={<main className="login-page">Comprobando acceso…</main>}><ProtectedAdmin /></Suspense>; }
