import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { authorizedUser, database } from "../../lib/auth";
import { signOut } from "../../login/actions";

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
  date: string;
  hasPhoto: boolean;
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
  const user = await authorizedUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();

  let record: PackageRecord | undefined;
  try {
    const rows = await database()`SELECT p.id, p.carrier, p.sender, p.tracking, p.type, p.category, p.reference, p.recipient, p.notes,
      COALESCE(NULLIF(BTRIM(auth_user.name), ''), NULLIF(BTRIM(auth_user.email), ''), CASE WHEN p.registered_by IS NULL THEN 'Sin usuario asociado' ELSE 'Usuario' END) AS "registeredBy",
      p.created_at AS date, (p.photo_key IS NOT NULL) AS "hasPhoto"
      FROM packages p LEFT JOIN neon_auth."user" auth_user ON auth_user.id::text = p.registered_by
      WHERE p.id = ${id} LIMIT 1`;
    record = rows[0] as PackageRecord | undefined;
  } catch {
    return <><div className="session-bar"><span>Sesión iniciada</span>{user.role === "admin" && <Link className="text-button" href="/admin">Administración</Link>}<form action={signOut}><button className="text-button">Cerrar sesión</button></form></div><main className="package-detail-page"><Link className="detail-back" href="/">← Volver a los paquetes</Link><section className="detail-card"><h1>No se pudo cargar el paquete</h1><p>Comprueba la conexión e inténtalo de nuevo.</p></section></main></>;
  }
  if (!record) notFound();

  return <><div className="session-bar"><span>Sesión iniciada</span>{user.role === "admin" && <Link className="text-button" href="/admin">Administración</Link>}<form action={signOut}><button className="text-button">Cerrar sesión</button></form></div><main className="package-detail-page">
    <Link className="detail-back" href="/">← Volver a los paquetes</Link>
    <div className="detail-heading"><div><div className="eyebrow">DETALLE DEL PAQUETE</div><h1>{record.sender}</h1><p>Seguimiento <strong>{record.tracking}</strong></p></div><span className="type-badge">{record.type || "Tipo sin identificar"}</span></div>
    <section className="detail-card" aria-labelledby="package-data-title">
      <div className="detail-section-heading"><h2 id="package-data-title">Datos del paquete</h2><span>Registrado {formatDate(record.date)}</span></div>
      <dl className="detail-grid">
        <div><dt>Transportista</dt><dd>{display(record.carrier)}</dd></div>
        <div><dt>Número de seguimiento</dt><dd>{display(record.tracking)}</dd></div>
        <div><dt>Referencia del envío o pedido</dt><dd>{display(record.reference)}</dd></div>
        <div><dt>Destinatario</dt><dd>{display(record.recipient)}</dd></div>
        <div><dt>Tipo de bulto</dt><dd>{display(record.type) === "—" ? "Sin identificar" : record.type}</dd></div>
        <div><dt>Categoría del paquete</dt><dd>{display(record.category) === "—" ? "Sin identificar" : record.category}</dd></div>
        <div><dt>Recibido por</dt><dd>{display(record.registeredBy) === "—" ? "Sin usuario asociado" : record.registeredBy}</dd></div>
        <div><dt>Fecha y hora de registro</dt><dd>{formatDate(record.date)}</dd></div>
      </dl>
      <div className="detail-notes"><h3>Observaciones</h3><p>{display(record.notes)}</p></div>
    </section>
    {record.hasPhoto && <section className="detail-card detail-photo-card" aria-labelledby="package-photo-title"><div className="detail-section-heading"><h2 id="package-photo-title">Foto de la etiqueta</h2><span>Almacenamiento privado</span></div><Image className="detail-photo" src={`/api/packages/${record.id}/photo`} alt={`Etiqueta del paquete ${record.tracking}`} width={1400} height={1000} unoptimized /></section>}
  </main></>;
}

export default function PackageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="login-page">Cargando detalle del paquete…</main>}><ProtectedPackageDetail params={params} /></Suspense>;
}
