"use client";

import { useReverification, useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState, type FormEvent } from "react";
import "./password-dialog.css";

export default function PasswordDialog({ onDismiss }: { onDismiss: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { isLoaded, isSignedIn, user } = useUser();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const updatePassword = useReverification(({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
    user?.updatePassword({ currentPassword, newPassword, signOutOfOtherSessions: true }),
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Allow Clerk to receive focus if it asks for additional verification.
    if (passwordSaving) dialog.show();
    else dialog.showModal();
    return () => dialog.close();
  }, [passwordSaving]);

  function closePasswordModal() {
    if (!passwordSaving) onDismiss();
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    if (!isLoaded || !isSignedIn || !user) {
      setPasswordError("Tu sesión no está disponible. Actualiza la página e inténtalo de nuevo.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("La nueva contraseña y su confirmación no coinciden.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("La nueva contraseña debe ser distinta de la actual.");
      return;
    }

    setPasswordSaving(true);
    try {
      await updatePassword({ currentPassword, newPassword });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setPasswordSaved(true);
    } catch (error) {
      const clerkError = error as { errors?: Array<{ longMessage?: string; message?: string }> };
      setPasswordError(clerkError.errors?.[0]?.longMessage || clerkError.errors?.[0]?.message || (error instanceof Error ? error.message : "No se pudo cambiar la contraseña."));
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="password-modal-backdrop"
      aria-labelledby="password-modal-title"
      onCancel={event => {
        event.preventDefault();
        closePasswordModal();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) closePasswordModal();
      }}
    >
      <section className="password-modal">
        <header className="password-modal-heading"><div><div className="eyebrow">SEGURIDAD DE LA CUENTA</div><h2 id="password-modal-title">Cambiar contraseña</h2><p>Actualiza la contraseña de tu cuenta.</p></div><button className="password-modal-close" type="button" onClick={closePasswordModal} disabled={passwordSaving} aria-label="Cerrar">×</button></header>
        {passwordSaved ? <div className="password-modal-success" role="status"><span aria-hidden="true">✓</span><div><strong>Contraseña actualizada</strong><p>Se cerraron las demás sesiones activas de tu cuenta.</p></div></div> : <form className="password-form" onSubmit={submitPassword}>
          <label>Contraseña actual<input type="password" autoComplete="current-password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} disabled={passwordSaving} autoFocus /></label>
          <label>Nueva contraseña<input type="password" autoComplete="new-password" required value={newPassword} onChange={event => setNewPassword(event.target.value)} disabled={passwordSaving} /></label>
          <label>Confirmar nueva contraseña<input type="password" autoComplete="new-password" required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} disabled={passwordSaving} /></label>
          {passwordError && <p className="password-modal-error" role="alert">{passwordError}</p>}
          <div className="password-modal-actions"><button className="password-cancel" type="button" onClick={closePasswordModal} disabled={passwordSaving}>Cancelar</button><button className="password-submit" type="submit" disabled={passwordSaving}>{passwordSaving ? "Guardando…" : "Actualizar contraseña"}</button></div>
        </form>}
      </section>
    </dialog>
  );
}
