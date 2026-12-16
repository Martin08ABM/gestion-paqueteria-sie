import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { SignOutButton } from "@clerk/nextjs";
import { authenticatedUser, clerkUserNames, database } from "../../lib/auth";

type PackageRecord = {
  id: string;
  carrier: string;
  sender: string;
  tracking: string;
  type: string;
  category: string;
  reference: string;
  recipient: string;
  notes: string;
  registeredBy: string | null;
  registeredById: string | null;
  date: string;
  hasPhoto: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  deletedById: string | null;
  deleteReason: string | null;
};

function display(value: string | null | undefined) {
  return value?.trim() || "—";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Madrid",
  }).format(new Date(value));
}

async function ProtectedPackageDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await authenticatedUser();
  if (!user) redirect("/sign-in");
  if (!user.role) redirect("/");

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();

  let record: PackageRecord | undefined;
  try {
    const rows = await database()`SELECT p.id, p.carrier, p.sender, p.tracking, p.type, p.category, p.reference, p.recipient, p.notes,
      p.registered_by AS "registeredById",
      p.created_at AS date, (p.photo_key IS NOT NULL) AS "hasPhoto",
      p.deleted_at AS "deletedAt", p.deleted_by AS "deletedById", p.delete_reason AS "deleteReason"
      FROM packages p
      WHERE p.id = ${id} LIMIT 1`;
    const row = rows[0] as Omit<PackageRecord, "registeredBy" | "deletedBy"> | undefined;
    if (row) {
      const names = await clerkUserNames([row.registeredById, row.deletedById]);
      record = {
        ...row,
        registeredBy: names.get(row.registeredById || "") || (row.registeredById ? "Usuario" : "Sin usuario asociado"),
        deletedBy: row.deletedById ? names.get(row.deletedById) || "Usuario" : null,
      };
    }
  } catch {
    return <div className="package-detail-shell"><header className="topbar package-detail-topbar"><Link className="detail-brand" href="/"><span className="brand-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m21 8-9 5-9-5 9-5 9 5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8M7.5 5.5l9 5"/></svg></span><span><strong>SIE Paquetes</strong><small>GESTIÓN INTERNA</small></span></Link><div className="breadcrumb">Gestión de paquetes <span>/</span> <strong>Detalle</strong></div><div className="top-right"><span className="online-dot"/><span className="top-right-label">ESPACIO INTERNO</span>{(user.role === "admin" || user.role === "superadmin" || user.role === "owner") && <Link className="text-button" href="/admin">Administración</Link>}<SignOutButton redirectUrl="/sign-in"><button className="text-button">Cerrar sesión</button></SignOutButton></div></header><main className="package-detail-page"><Link className="detail-back" href="/">← Volver a los paquetes</Link><section className="detail-card"><h1>No se pudo cargar el paquete</h1><p>Comprueba la conexión e inténtalo de nuevo.</p></section></main></div>;
  }
  if (!record) notFound();

  return <div className="package-detail-shell"><header className="topbar package-detail-topbar"><Link className="detail-brand" href="/"><span className="brand-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m21 8-9 5-9-5 9-5 9 5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8M7.5 5.5l9 5"/></svg></span><span><strong>SIE Paquetes</strong><small>GESTIÓN INTERNA</small></span></Link><div className="breadcrumb">Gestión de paquetes <span>/</span> <strong>Detalle</strong></div><div className="top-right"><span className="online-dot"/><span className="top-right-label">ESPACIO INTERNO</span>{(user.role === "admin" || user.role === "superadmin" || user.role === "owner") && <Link className="text-button" href="/admin">Administración</Link>}<SignOutButton redirectUrl="/sign-in"><button className="text-button">Cerrar sesión</button></SignOutButton></div></header><main className="package-detail-page">
    <Link className="detail-back" href="/">← Volver a los paquetes</Link>
    <div className="detail-heading"><div><div className="eyebrow">DETALLE DEL PAQUETE</div><h1>{record.sender}</h1><p>Seguimiento <strong>{record.tracking}</strong></p></div><div className="detail-heading-badges"><span className="type-badge">{record.type || "Tipo sin identificar"}</span><span className={record.deletedAt ? "deleted-badge" : "active-badge"}>{record.deletedAt ? "Eliminado" : "Activo"}</span></div></div>
    <section className="detail-card" aria-labelledby="package-data-title">
      <div className="detail-section-heading"><h2 id="package-data-title">Datos del paquete</h2><span>Registrado {formatDate(record.date)}</span></div>
      <dl className="detail-grid">
        <div><dt>Estado</dt><dd><span className={record.deletedAt ? "deleted-badge" : "active-badge"}>{record.deletedAt ? "Eliminado" : "Activo"}</span></dd></div>
        <div><dt>Transportista</dt><dd>{display(record.carrier)}</dd></div>
        <div><dt>Número de seguimiento</dt><dd>{display(record.tracking)}</dd></div>
        <div><dt>Referencia del envío o pedido</dt><dd>{display(record.reference)}</dd></div>
        <div><dt>Destinatario</dt><dd>{display(record.recipient)}</dd></div>
        <div><dt>Tipo de bulto</dt><dd>{display(record.type) === "—" ? "Sin identificar" : record.type}</dd></div>
        <div><dt>Categoría del paquete</dt><dd>{display(record.category) === "—" ? "Sin identificar" : record.category}</dd></div>
        <div><dt>Recibido por</dt><dd>{display(record.registeredBy) === "—" ? "Sin usuario asociado" : record.registeredBy}</dd></div>
        <div><dt>Fecha y hora de registro</dt><dd>{formatDate(record.date)}</dd></div>
        {record.deletedAt && <><div><dt>Fecha y hora de eliminación</dt><dd>{formatDate(record.deletedAt)}</dd></div><div><dt>Motivo de eliminación</dt><dd>{display(record.deleteReason)}</dd></div><div><dt>Eliminado por</dt><dd>{display(record.deletedBy)}</dd></div></>}
      </dl>
      <div className="detail-notes"><h3>Observaciones</h3><p>{display(record.notes)}</p></div>
    </section>
    {record.hasPhoto && <section className="detail-card detail-photo-card" aria-labelledby="package-photo-title"><div className="detail-section-heading"><h2 id="package-photo-title">Foto de la etiqueta</h2><span>Almacenamiento privado</span></div><Image className="detail-photo" src={`/api/packages/${record.id}/photo`} alt={`Etiqueta del paquete ${record.tracking}`} width={1400} height={1000} unoptimized /></section>}
  </main></div>;
}

export default function PackageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="login-page">Cargando detalle del paquete…</main>}><ProtectedPackageDetail params={params} /></Suspense>;
}
