"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type User = { id: string; name?: string; role: "admin" | "companion"; active: boolean };
export default function AdminPanel() {
  const [users, setUsers] = useState<User[]>([]);
  const [id, setId] = useState("");
  const [role, setRole] = useState<"admin" | "companion">("companion");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const response = await fetch('/api/admin/users', { cache: 'no-store' });
    if (!response.ok) throw new Error('No se han podido cargar los usuarios.');
    setUsers(await response.json());
  }
  useEffect(() => { void fetch('/api/admin/users', { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error(); setUsers(await r.json()); }).catch(() => setError('No se han podido cargar los usuarios.')); }, []);
  async function save(user: User) {
    setBusy(true); setError("");
    try {
      const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(user) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await load(); return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'No se ha podido actualizar el usuario.'); return false; }
    finally { setBusy(false); }
  }
  async function add(e: FormEvent) { e.preventDefault(); if (await save({ id: id.trim(), role, active: true })) setId(""); }
  return <main className="admin-page">
    <Link href="/" className="text-button">← Volver a paquetes</Link>
    <h1>Administración de usuarios</h1>
    <p>Autoriza únicamente IDs de cuentas existentes de Neon Auth. La autorización no crea cuentas.</p><form className="admin-add" onSubmit={add}><label>ID de Neon Auth<input required maxLength={200} value={id} onChange={e => setId(e.target.value)}/></label><label>Rol<select value={role} onChange={e => setRole(e.target.value as typeof role)}><option value="companion">Compañero</option><option value="admin">Administrador</option></select></label><button className="primary-button" disabled={busy}>Autorizar</button></form>{error && <p className="analysis-error" role="alert">{error}</p>}<div className="table-card"><div className="table-scroll"><table><thead><tr><th>USUARIO</th><th>ROL</th><th>ESTADO</th><th>ACCIONES</th></tr></thead><tbody>{users.map(user => <tr key={user.id}><td className="admin-user-cell"><strong>{user.name || "Nombre no disponible"}</strong><small>{user.id}</small></td><td><select aria-label={`Rol de ${user.name || user.id}`} value={user.role} disabled={busy} onChange={e => void save({ ...user, role: e.target.value as User['role'] })}><option value="companion">Compañero</option><option value="admin">Administrador</option></select></td><td>{user.active ? 'Activo' : 'Desactivado'}</td><td><button className="secondary-button" disabled={busy} onClick={() => { if (user.active && !window.confirm('¿Desactivar el acceso de este usuario?')) return; void save({ ...user, active: !user.active }); }}>{user.active ? 'Desactivar' : 'Activar'}</button></td></tr>)}</tbody></table></div></div></main>;
}
