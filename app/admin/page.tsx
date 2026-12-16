import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { authenticatedUser } from "../lib/auth";
import AdminPanel from "./panel";
async function ProtectedAdmin() {
  await connection();
  const user = await authenticatedUser();
  if (!user) redirect("/sign-in");
  if (user.role !== "admin" && user.role !== "superadmin" && user.role !== "owner") redirect("/");
  return <AdminPanel isSuperAdmin={user.role === "superadmin" || user.role === "owner"} isOwner={user.role === "owner"} />;
}
export default function Admin() { return <Suspense fallback={<main className="login-page">Comprobando acceso…</main>}><ProtectedAdmin /></Suspense>; }
