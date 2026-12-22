import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { authorizedUser } from "../lib/auth";
import ZohoTestPanel from "./zoho-test-panel";
async function ProtectedAdmin() {
  await connection();
  const user = await authorizedUser();
  if (!user) redirect("/sign-in");
  return <ZohoTestPanel currentUserId={user.id} />;
}
export default function Admin() { return <Suspense fallback={<main className="login-page">Comprobando acceso…</main>}><ProtectedAdmin /></Suspense>; }
