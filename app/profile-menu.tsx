"use client";

import { SignOutButton } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export default function ProfileMenu({ name, email, isAdmin, onPassword, onEditName }: { name: string; email: string; isAdmin: boolean; onPassword: () => void; onEditName: () => void }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const initial = (name || email || "U").trim().charAt(0).toLocaleUpperCase("es");
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return <div className="profile-menu" ref={menuRef}>
    <button className="profile-menu-trigger" type="button" aria-label="Abrir menú de perfil" aria-haspopup="menu" aria-expanded={open} aria-controls="profile-actions-menu" onClick={() => setOpen(current => !current)}>
      <span className="profile-menu-avatar" aria-hidden="true">{initial}</span>
      <span className="profile-menu-chevron" aria-hidden="true">⌄</span>
    </button>
    {open && <div className="profile-menu-popover" id="profile-actions-menu" role="menu" aria-label="Opciones de perfil">
      <div className="profile-menu-user">
        <span className="profile-menu-avatar profile-menu-avatar-large" aria-hidden="true">{initial}</span>
        <span className="profile-menu-user-text"><strong>{name || "Usuario"}</strong><small>{email}</small></span>
      </div>
      <div className="profile-menu-session"><span className="online-dot"/> Sesión iniciada <span>{isAdmin ? "Administrador" : "Usuario"}</span></div>
      <div className="profile-menu-divider"/>
      <button className="profile-menu-item" role="menuitem" type="button" onClick={() => { setOpen(false); onEditName(); }}><span className="profile-menu-item-icon" aria-hidden="true">✎</span> Editar nombre</button>
      <button className="profile-menu-item" role="menuitem" type="button" onClick={() => { setOpen(false); onPassword(); }}><span className="profile-menu-item-icon" aria-hidden="true">♙</span> Cambiar contraseña</button>
      {isAdmin && <Link className="profile-menu-item" role="menuitem" href="/admin" onClick={() => setOpen(false)}><span className="profile-menu-item-icon" aria-hidden="true">⚙</span> Administración</Link>}
      <SignOutButton redirectUrl="/sign-in"><button className="profile-menu-item profile-menu-signout" role="menuitem" type="button"><span className="profile-menu-item-icon" aria-hidden="true">↪</span> Cerrar sesión</button></SignOutButton>
    </div>}
  </div>;
}
