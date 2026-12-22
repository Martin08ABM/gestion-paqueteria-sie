"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type User = { id: string; name: string; active: boolean; linked: boolean };

export default function ZohoTestPanel({ currentUserId }: { currentUserId: string }) {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const response = await fetch("/api/admin/users", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudieron cargar los usuarios.");
    const data = await response.json();
    setUsers(data.users);
  }
  useEffect(() => {
    let active = true;
    void fetch("/api/admin/users", { cache: "no-store" }).then(response => {
      if (!response.ok) throw new Error("No se pudieron cargar los usuarios.");
      return response.json();
    }).then(data => { if (active) setUsers(data.users); }).catch(() => { if (active) setError("No se pudieron cargar los usuarios."); });
    return () => { active = false; };
  }, []);
  async function toggle(user: User) {
    if (user.active && !window.confirm(`¿Retirar el acceso a la aplicación a ${user.name}? Su cuenta de Zoho no se modifica.`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: user.id, active: !user.active }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo actualizar el acceso.");
      if (user.id === currentUserId && user.active) { router.replace("/sign-in"); return; }
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo actualizar el acceso."); }
    finally { setBusy(false); }
  }
  return <main className="admin-page"><Link href="/" className="admin-back">← Volver a paquetes</Link>
    <header className="admin-hero"><div><h1>Acceso del equipo</h1><p>Todos los usuarios activos tienen los mismos permisos. Retirar el acceso no modifica su cuenta de Zoho.</p><p>Estás en la rama de prueba.</p></div></header>
    {error && <div className="admin-error" role="alert">{error}</div>}
    <section className="admin-section"><h2>Usuarios</h2><div className="admin-members-card"><div className="table-scroll"><table className="admin-members-table"><thead><tr><th>PERSONA</th><th>ZOHO</th><th>ACCESO</th><th>ACCIÓN</th></tr></thead><tbody>
      {users.map(user => <tr key={user.id}><td>{user.name}</td><td>{user.linked ? "Asociado" : "Pendiente de asociar"}</td><td>{user.active ? "Activo" : "Desactivado"}</td><td><button className="admin-member-action" disabled={busy} onClick={() => void toggle(user)}>{user.active ? "Retirar acceso" : "Restablecer acceso"}</button></td></tr>)}
    </tbody></table></div></div></section></main>;
}
