"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Role = "admin" | "companion";
type User = { id: string; name?: string; role: Role; active: boolean };
type PendingUser = { id: string; name: string; email: string; createdAt: number };
type UsersResponse = { users: User[]; pending: PendingUser[] };

async function getUsers(): Promise<UsersResponse> {
  const response = await fetch("/api/admin/users", { cache: "no-store" });
  if (!response.ok) throw new Error("No se han podido cargar los usuarios.");
  return response.json();
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("es") || "?";
}

function formatCreatedAt(timestamp: number) {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(new Date(timestamp));
}

export default function AdminPanel() {
  const [users, setUsers] = useState<User[]>([]);
  const [pending, setPending] = useState<PendingUser[]>([]);
  const [pendingRoles, setPendingRoles] = useState<Record<string, Role>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const result = await getUsers();
    setUsers(result.users);
    setPending(result.pending);
    setPendingRoles(current => Object.fromEntries(result.pending.map(user => [user.id, current[user.id] || "companion"])));
  }, []);

  useEffect(() => {
    let active = true;
    void getUsers().then(result => {
      if (!active) return;
      setUsers(result.users);
      setPending(result.pending);
      setPendingRoles(current => Object.fromEntries(result.pending.map(user => [user.id, current[user.id] || "companion"])));
      setLoading(false);
    }).catch(() => {
      if (!active) return;
      setError("No se han podido cargar las solicitudes. Recarga la página para volver a intentarlo.");
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function save(user: User) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await load();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se ha podido actualizar el usuario.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function removeAccount(user: { id: string; name: string }) {
    const confirmed = window.confirm(`¿Eliminar definitivamente la cuenta de ${user.name}? Se borrará también su cuenta de Clerk si procede. Sus paquetes se conservarán, aunque su nombre podría dejar de aparecer como autor.`);
    if (!confirmed) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se ha podido eliminar la cuenta.");
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  const activeUsers = users.filter(user => user.active).length;
  const adminUsers = users.filter(user => user.active && user.role === "admin").length;

  return <main className="admin-page">
    <div className="admin-topline">
      <Link href="/" className="admin-back"><span aria-hidden="true">←</span> Volver a paquetes</Link>
      <span className="admin-secure"><span aria-hidden="true">●</span> ZONA DE ADMINISTRACIÓN</span>
    </div>

    <header className="admin-hero">
      <div>
        <div className="admin-kicker"><span className="admin-kicker-mark">S</span> SIE PAQUETES <span className="admin-kicker-divider">/</span> ACCESOS</div>
        <h1>Equipo y permisos</h1>
        <p>Revisa las nuevas cuentas y controla quién puede acceder a la gestión de paquetes.</p>
      </div>
      <div className="admin-hero-badge" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none"><path d="M24 5 39 11v11c0 10-6.3 16.7-15 21-8.7-4.3-15-11-15-21V11L24 5Z" stroke="currentColor" strokeWidth="1.7"/><path d="m17 24 4.5 4.5L31 19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </div>
    </header>

    <section className="admin-stats" aria-label="Resumen de usuarios">
      <article className="admin-stat-card admin-stat-pending"><span className="admin-stat-label">POR REVISAR</span><strong>{loading ? "—" : pending.length.toString().padStart(2, "0")}</strong><span className="admin-stat-caption">Solicitudes pendientes</span></article>
      <article className="admin-stat-card"><span className="admin-stat-label">CON ACCESO</span><strong>{loading ? "—" : activeUsers.toString().padStart(2, "0")}</strong><span className="admin-stat-caption">Usuarios activos</span></article>
      <article className="admin-stat-card"><span className="admin-stat-label">ADMINISTRACIÓN</span><strong>{loading ? "—" : adminUsers.toString().padStart(2, "0")}</strong><span className="admin-stat-caption">Administradores activos</span></article>
    </section>

    {error && <div className="admin-error" role="alert"><span aria-hidden="true">!</span><p>{error}</p></div>}

    <section className="admin-section">
      <header className="admin-section-heading">
        <div><span className="admin-overline">REVISIÓN DE ACCESOS</span><h2>Solicitudes pendientes</h2><p>Elige el nivel de acceso antes de autorizar cada cuenta.</p></div>
        <span className={`admin-count ${pending.length ? "has-pending" : ""}`}>{pending.length} {pending.length === 1 ? "solicitud" : "solicitudes"}</span>
      </header>

      {loading ? <div className="admin-empty"><span className="admin-loader" aria-hidden="true"/><strong>Cargando solicitudes</strong><p>Consultando las cuentas registradas.</p></div>
        : pending.length ? <div className="admin-request-list">{pending.map(user => <article className="admin-request" key={user.id}>
          <div className="admin-request-identity">
            <span className="admin-avatar pending-avatar">{initials(user.name || user.email)}</span>
            <div className="admin-request-name"><strong>{user.name || "Nombre no disponible"}</strong><span>{user.email || "Sin correo asociado"}</span><code>{user.id}</code></div>
          </div>
          <div className="admin-request-meta"><span className="admin-meta-label">REGISTRO</span><span>{formatCreatedAt(user.createdAt)}</span></div>
          <label className="admin-role-field"><span className="admin-meta-label">TIPO DE CUENTA</span><select aria-label={`Tipo de cuenta de ${user.name}`} value={pendingRoles[user.id] || "companion"} disabled={busy} onChange={event => setPendingRoles(current => ({ ...current, [user.id]: event.target.value as Role }))}><option value="companion">Compañero</option><option value="admin">Administrador</option></select></label>
          <div className="admin-request-actions"><button className="admin-approve" disabled={busy} onClick={() => void save({ id: user.id, name: user.name, role: pendingRoles[user.id] || "companion", active: true })}>{busy ? "Guardando…" : "Autorizar"}<span aria-hidden="true">→</span></button><button className="admin-delete" disabled={busy} onClick={() => void removeAccount(user)}>Eliminar</button></div>
        </article>)}</div>
          : <div className="admin-empty"><span className="admin-empty-check" aria-hidden="true">✓</span><strong>Todo al día</strong><p>No hay cuentas pendientes de autorización.</p></div>}
    </section>

    <section className="admin-section admin-members-section">
      <header className="admin-section-heading">
        <div><span className="admin-overline">GESTIÓN DEL EQUIPO</span><h2>Usuarios autorizados</h2><p>Actualiza roles o retira el acceso cuando sea necesario.</p></div>
        <span className="admin-count">{users.length} {users.length === 1 ? "miembro" : "miembros"}</span>
      </header>
      <div className="admin-members-card"><div className="table-scroll"><table className="admin-members-table"><thead><tr><th>MIEMBRO</th><th>ROL</th><th>ESTADO</th><th className="admin-action-heading">ACCESO</th></tr></thead><tbody>
        {users.map(user => <tr key={user.id}>
          <td><div className="admin-member-cell"><span className="admin-avatar">{initials(user.name || user.id)}</span><span className="admin-member-name"><strong>{user.name || "Nombre no disponible"}</strong><code>{user.id}</code></span></div></td>
          <td><select className="admin-member-role" aria-label={`Rol de ${user.name || user.id}`} value={user.role} disabled={busy} onChange={event => void save({ ...user, role: event.target.value as Role })}><option value="companion">Compañero</option><option value="admin">Administrador</option></select></td>
          <td><span className={`admin-status ${user.active ? "is-active" : "is-disabled"}`}><span/> {user.active ? "Activo" : "Desactivado"}</span></td>
          <td className="admin-action-cell"><div className="admin-member-actions"><button className="admin-member-action" disabled={busy} onClick={() => { if (user.active && !window.confirm("¿Desactivar el acceso de este usuario?")) return; void save({ ...user, active: !user.active }); }}>{user.active ? "Desactivar" : "Reactivar"}</button><button className="admin-delete" disabled={busy} onClick={() => void removeAccount({ id: user.id, name: user.name || user.id })}>Eliminar</button></div></td>
        </tr>)}
        {!loading && users.length === 0 && <tr><td colSpan={4} className="admin-members-empty">Todavía no hay usuarios autorizados.</td></tr>}
      </tbody></table></div></div>
      <p className="admin-footnote"><span aria-hidden="true">ⓘ</span> Los cambios de rol se aplican de inmediato. Siempre debe quedar al menos un administrador activo.</p>
    </section>
  </main>;
}
