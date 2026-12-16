"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState, type FormEvent } from "react";
import "./name-dialog.css";

export default function NameDialog({ initialName, onDismiss, onSaved }: { initialName: string; onDismiss: () => void; onSaved: () => void }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const [firstName, setFirstName] = useState(user?.firstName || initialName.trim().split(/\s+/)[0] || "");
  const [lastName, setLastName] = useState(user?.lastName || initialName.trim().split(/\s+/).slice(1).join(" ") || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!isLoaded || !isSignedIn || !user) {
      setError("No se ha podido comprobar tu sesión. Recarga la página e inténtalo de nuevo.");
      return;
    }
    setSaving(true);
    try {
      await user.update({ firstName: firstName.trim(), lastName: lastName.trim() });
      onSaved();
    } catch (cause) {
      const clerkError = cause as { errors?: Array<{ longMessage?: string; message?: string }> };
      setError(clerkError.errors?.[0]?.longMessage || clerkError.errors?.[0]?.message || (cause instanceof Error ? cause.message : "No se pudo guardar el nombre."));
    } finally {
      setSaving(false);
    }
  }

  return <dialog ref={dialogRef} className="name-dialog" aria-labelledby="name-dialog-title" onCancel={event => { event.preventDefault(); if (!saving) onDismiss(); }} onClick={event => { if (event.target === event.currentTarget && !saving) onDismiss(); }}>
    <header className="name-dialog-heading"><div><div className="eyebrow">PERFIL DE CUENTA</div><h2 id="name-dialog-title">Tu nombre</h2><p>Así aparecerá en los registros de paquetes.</p></div><button className="password-modal-close" type="button" onClick={onDismiss} disabled={saving} aria-label="Cerrar">×</button></header>
    <form className="password-form" onSubmit={submit}>
      <label>Nombre<input autoComplete="given-name" required maxLength={100} value={firstName} onChange={event => setFirstName(event.target.value)} disabled={saving} /></label>
      <label>Apellidos<input autoComplete="family-name" required maxLength={100} value={lastName} onChange={event => setLastName(event.target.value)} disabled={saving} /></label>
      {error && <p className="password-modal-error" role="alert">{error}</p>}
      <div className="password-modal-actions"><button className="password-cancel" type="button" onClick={onDismiss} disabled={saving}>Cancelar</button><button className="password-submit" type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar nombre"}</button></div>
    </form>
  </dialog>;
}
