"use client";

import { useMemo, useState, useRef, useEffect, useCallback, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PasswordDialog from "./password-dialog";
import NameDialog from "./name-dialog";
import ProfileMenu from "./profile-menu";
import PwaInstallButton from "./pwa-install-button";
import PackageRealtimeSync from "./package-realtime-sync";
import DeliverySheetDialog from "./delivery-sheet-dialog";

type Fields = { carrier: string; sender: string; tracking: string; type: string; category: string; reference: string; recipient: string; notes: string };
type Package = Fields & { id: string; date: string; registeredBy: string | null; hasPhoto: boolean; deletedAt: string | null; deletedBy: string | null; deleteReason: string | null };
const emptyFields: Fields = { carrier: "", sender: "", tracking: "", type: "", category: "", reference: "", recipient: "", notes: "" };
const carriers = ["SEUR", "Correos Express", "Correos", "MRW", "DHL", "UPS", "Otro"];
const types = ["Caja", "Sobre", "Palé", "Otro"];
const categories = ["SWAP", "Reparación", "Pedido", "Devolución", "Otra"];
const deleteReasons = ["Duplicado", "Error de registro", "Registro de prueba", "Cancelación del envío", "Otro"];
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    box: <><path d="m21 8-9 5-9-5 9-5 9 5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8M7.5 5.5l9 5"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></>,
    plus: <path d="M12 5v14M5 12h14"/>, search: <><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>, camera: <><path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>, close: <path d="M6 6l12 12M18 6 6 18"/>,
    check: <path d="m5 12 4 4L19 6"/>, info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function formatDate(value: string) { return new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)).replace(",", " ·"); }

export default function Home({ userId, isAdmin, receivedBy, profileName, profileEmail }: { userId: string; isAdmin: boolean; receivedBy: string; profileName: string; profileEmail: string }) {
  const router = useRouter();
  const [packages, setPackages] = useState<Package[]>([]);
  const [view, setView] = useState<"dashboard" | "history">("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const searchParams = useSearchParams();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);

  function dismissPassword() {
    setPasswordOpen(false);
    const url = new URL(window.location.href);
    if (url.searchParams.get("account") === "password") {
      url.searchParams.delete("account");
      window.history.replaceState(null, "", url);
    }
  }

  const [formOpen, setFormOpen] = useState(false);
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [carrier, setCarrier] = useState("");
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const [review, setReview] = useState("");
  const [oldCutoff, setOldCutoff] = useState(0);
  const [deleteError, setDeleteError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [photoPackage, setPhotoPackage] = useState<Package | null>(null);
  const [photoLoadError, setPhotoLoadError] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [fields, setFields] = useState<Fields>(emptyFields);
  const editedFields = useRef(new Set<keyof Fields>());
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState("");
  const [analysisError, setAnalysisError] = useState(false);
  const analysisRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { analysisRequest.current?.abort(); }, []);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const loadPackages = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/packages", { signal, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401) setPackages([]);
        throw new Error(result.error || "No se han podido cargar los paquetes.");
      }
      setLoadError(""); setPackages(result);
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(error instanceof Error ? error.message : "No se han podido cargar los paquetes.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  const refreshPackages = useCallback(() => { void loadPackages(); }, [loadPackages]);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/packages", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) {
          if (response.status === 401 && !controller.signal.aborted) setPackages([]);
          throw new Error(result.error || "No se han podido cargar los paquetes.");
        }
        return result;
      })
      .then(result => { if (!controller.signal.aborted) { setLoadError(""); setPackages(result); } })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "No se han podido cargar los paquetes."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const [notice, setNotice] = useState(false);
  const trackingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of packages.filter(item => !item.deletedAt)) {
      const tracking = item.tracking.trim().toLocaleLowerCase("es");
      counts.set(tracking, (counts.get(tracking) || 0) + 1);
    }
    return counts;
  }, [packages]);
  const activePackages = useMemo(() => packages.filter(item => !item.deletedAt), [packages]);
  const filtered = useMemo(() => packages.filter(p => `${p.sender} ${p.tracking} ${p.carrier} ${p.type} ${p.category} ${p.reference} ${p.recipient} ${p.notes} ${p.deleteReason || ""} ${p.deletedBy || ""}`.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")) && (!carrier || p.carrier === carrier) && (!type || (type === "unidentified" ? !p.type : p.type === type)) && (!category || (category === "unidentified" ? !p.category : p.category === category)) && (!review || (review === "duplicates" ? (trackingCounts.get(p.tracking.trim().toLocaleLowerCase("es")) || 0) > 1 : new Date(p.date).getTime() < oldCutoff))), [packages, query, carrier, type, category, review, oldCutoff, trackingCounts]);
  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setSaveError("");
    try {
      const body = new FormData();
      body.append("package", JSON.stringify(fields));
      if (photoFile) body.append("image", photoFile, photoFile.name);
      const response = await fetch("/api/packages", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se ha podido guardar el paquete.");
      setPackages(current => [result, ...current]);
      savingRef.current = false; closeForm(); setView("dashboard"); setNotice(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "No se ha podido conectar. Inténtalo de nuevo.");
    } finally { savingRef.current = false; setSaving(false); }
  }
  function closeForm() {
    if (savingRef.current) return;
    analysisRequest.current?.abort(); analysisRequest.current = null;
    setAnalyzing(false); setAnalysisMessage(""); setAnalysisError(false);
    setPhotoName(""); setPhotoFile(null); setSaveError("");
    editedFields.current.clear(); setFields(emptyFields);
    setFormOpen(false);
  }
  function removePackage(id: string) {
    setDeleteError("");
    setDeleteReason("");
    setDeleteTarget(id);
  }
  async function confirmPackageDeletion() {
    if (!deleteTarget || !deleteReason || deleting) return;
    setDeleteError("");
    setDeleting(true);
    try {
      const response = await fetch(`/api/packages/${deleteTarget}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: deleteReason }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se ha podido eliminar el paquete.");
      setPackages(current => current.map(item => item.id === deleteTarget ? { ...item, deletedAt: result.deletedAt, deletedBy: result.deletedBy, deleteReason: result.deleteReason } : item));
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "No se ha podido eliminar el paquete.");
    } finally { setDeleting(false); }
  }
  function openForm() { setNotice(false); setFormOpen(true); }
  function updateField(name: keyof Fields, value: string) {
    editedFields.current.add(name);
    setFields(current => ({ ...current, [name]: value }));
  }
  function selectPhoto(file: File | null) {
    analysisRequest.current?.abort(); analysisRequest.current = null;
    setAnalyzing(false); setAnalysisMessage(""); setAnalysisError(false);
    setPhotoFile(file); setPhotoName(file?.name || "");
    setFields(current => {
      const next = { ...current };
      for (const key of Object.keys(next) as (keyof Fields)[]) if (!editedFields.current.has(key)) next[key] = "";
      return next;
    });
    if (!file) return;
    void analyzeLabel(file);
  }
  async function analyzeLabel(file: File) {
    analysisRequest.current?.abort();
    const controller = new AbortController(); analysisRequest.current = controller;
    setAnalyzing(true); setAnalysisMessage(""); setAnalysisError(false);
    const body = new FormData(); body.append("image", file);
    try {
      const response = await fetch("/api/analyze-label", { method: "POST", body, signal: controller.signal });
      const result = await response.json();
      if (analysisRequest.current !== controller || controller.signal.aborted) return;
      if (!response.ok) throw new Error(result.error || "No se ha podido analizar la etiqueta.");
      setFields(current => {
        const next = { ...current };
        for (const key of Object.keys(next) as (keyof Fields)[]) {
          if (!editedFields.current.has(key) && typeof result[key] === "string") next[key] = result[key];
        }
        return next;
      });
      setAnalysisMessage("Análisis terminado. Revisa los datos y completa los campos que falten.");
    } catch (error) {
      if (analysisRequest.current !== controller || controller.signal.aborted) return;
      setAnalysisError(true);
      setAnalysisMessage(error instanceof Error ? error.message : "No se ha podido conectar. Completa el formulario manualmente.");
    } finally {
      if (analysisRequest.current === controller) { analysisRequest.current = null; setAnalyzing(false); }
    }
  }
  return <div className={sidebarCollapsed ? "app-shell sidebar-collapsed" : "app-shell"}>
    <aside className="sidebar" id="sidebar-navigation">
      <div className="brand"><div className="brand-mark"><Icon name="box" size={23}/></div><div className="sidebar-text brand-text"><strong>SIE <span>Paquetes</span></strong><small>GESTIÓN INTERNA</small></div></div>
      <button type="button" className="sidebar-toggle" onClick={() => setSidebarCollapsed(current => !current)} aria-label={sidebarCollapsed ? "Expandir barra lateral" : "Comprimir barra lateral"} aria-expanded={!sidebarCollapsed} aria-controls="sidebar-navigation" title={sidebarCollapsed ? "Expandir barra lateral" : "Comprimir barra lateral"}><span aria-hidden="true">{sidebarCollapsed ? "›" : "‹"}</span></button>
      <div className="nav-label">MENÚ PRINCIPAL</div>
      <nav aria-label="Navegación principal"><button className={view === "dashboard" ? "nav-item active" : "nav-item"} aria-label="Panel principal" title="Panel principal" onClick={() => setView("dashboard")}><Icon name="grid" size={18}/><span className="sidebar-text">Panel principal</span></button><button className={view === "history" ? "nav-item active" : "nav-item"} aria-label="Historial" title="Historial" onClick={() => setView("history")}><Icon name="history" size={18}/><span className="sidebar-text">Historial</span></button></nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><span className="note-icon"><Icon name="info" size={17}/></span><div><strong>Gestión de recepción</strong><p>Las fotos se guardan en almacenamiento privado.</p></div></div><div className="profile"><div className="avatar">S</div><div className="sidebar-text"><strong>Equipo SIE</strong><small>Gestión de paquetes</small></div></div></div>
    </aside>
    <div className="main-area"><header className="topbar"><div className="mobile-brand"><span className="brand-mark"><Icon name="box" size={19}/></span><strong>SIE Paquetes</strong></div><div className="breadcrumb">Gestión de paquetes <span>/</span> <strong>{view === "dashboard" ? "Panel principal" : "Historial"}</strong></div><PwaInstallButton/><PackageRealtimeSync userId={userId} packages={packages} loading={loading} onPackagesChanged={refreshPackages}/><div className="top-right"><span className="online-dot"/><span className="top-right-label">ESPACIO INTERNO</span><ProfileMenu onPassword={() => setPasswordOpen(true)} onEditName={() => setNameOpen(true)} name={profileName} email={profileEmail} isAdmin={isAdmin}/></div></header>
      <main className="content">
        <div className="page-heading"><div><div className="eyebrow">RECEPCIÓN DE PAQUETES</div><h1>{view === "dashboard" ? "Panel principal" : "Historial de paquetes"}</h1><p>{view === "dashboard" ? "Toda la actividad de recepción, de un vistazo." : "Consulta y encuentra los paquetes registrados."}</p></div><div className="page-heading-actions"><button className="secondary-button" onClick={() => setDeliverySheetOpen(true)}>Leer hoja de entrega</button><button className="primary-button" onClick={openForm}><Icon name="plus" size={19}/> Registrar paquete</button></div></div>
        {notice && <div className="success-message" role="status"><Icon name="check" size={18}/> Paquete guardado correctamente.<button onClick={() => setNotice(false)} aria-label="Cerrar aviso"><Icon name="close" size={16}/></button></div>}
        {view === "dashboard" && <><div className="overview"><div><div className="overview-icon"><Icon name="box" size={23}/></div><div><span className="stat-label">PAQUETES REGISTRADOS</span><div className="stat-number">{activePackages.length.toString().padStart(2, "0")}</div><span className="stat-foot">En la base de datos</span></div></div><div className="overview-decoration"><span></span><span></span><span></span></div></div><div className="section-heading"><div><div className="eyebrow">ACTIVIDAD RECIENTE</div><h2>Últimos paquetes</h2><p>Los registros más recientes aparecen aquí.</p></div><button className="text-button" onClick={() => setView("history")}>Ver historial completo <Icon name="arrow" size={17}/></button></div></>}
        {view === "history" && <div className="filters"><label className="search-box"><Icon name="search" size={18}/><span className="sr-only">Buscar paquetes</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar remitente, referencia, destinatario..." /></label><label><span className="sr-only">Filtrar por transportista</span><select value={carrier} onChange={e => setCarrier(e.target.value)}><option value="">Todos los transportistas</option>{[...new Set([...carriers, ...packages.map(p => p.carrier)])].map(c => <option key={c}>{c}</option>)}</select></label><label><span className="sr-only">Filtrar por tipo</span><select value={type} onChange={e => setType(e.target.value)}><option value="">Todos los tipos</option>{types.map(t => <option key={t}>{t}</option>)}<option value="unidentified">Sin identificar</option></select></label><label><span className="sr-only">Filtrar por categoría</span><select value={category} onChange={e => setCategory(e.target.value)}><option value="">Todas las categorías</option>{categories.map(c => <option key={c}>{c}</option>)}<option value="unidentified">Sin identificar</option></select></label><label><span className="sr-only">Revisar registros</span><select value={review} onChange={e => { setReview(e.target.value); setOldCutoff(Date.now() - 90 * 86400000); }}><option value="">Todos los registros</option><option value="duplicates">Posibles duplicados</option><option value="old">Más de 90 días</option></select></label></div>}
        {deleteError && <p className="analysis-message analysis-error" role="alert">{deleteError}</p>}
        {loadError && <div className="analysis-message analysis-error" role="alert">{loadError} <button className="text-button" onClick={() => { setLoading(true); setLoadError(""); void loadPackages(); }}>Reintentar carga</button></div>}
        {loading && <p className="analysis-message" role="status">Cargando paquetes…</p>}
        {!loading && !loadError && <div className="table-card"><div className="table-top"><div><span className="list-title">{view === "dashboard" ? "Registros recientes" : "Todos los registros"}</span><span className="count-badge">{view === "dashboard" ? Math.min(activePackages.length, 5) : filtered.length}</span></div><span className="table-caption">Ordenados por fecha de registro</span></div><div className="table-scroll"><table><thead><tr><th>FECHA DE REGISTRO</th><th>REMITENTE</th><th>TRANSPORTISTA</th><th>Nº DE SEGUIMIENTO</th><th>TIPO DE BULTO</th><th>CATEGORÍA</th><th>REFERENCIA</th><th>DESTINATARIO</th><th>OBSERVACIONES</th><th>FOTO</th><th>RECIBIDO POR</th>{view === "history" && <><th>ESTADO</th><th>MOTIVO DE ELIMINACIÓN</th><th>ELIMINADO POR</th></>}{isAdmin && <th>ACCIONES</th>}</tr></thead><tbody>{(view === "dashboard" ? activePackages.slice(0, 5) : filtered).map(p => <tr key={p.id} className={p.deletedAt ? "package-row deleted-package" : "package-row"} onClick={event => { if (event.target instanceof Element && event.target.closest("a, button")) return; router.push(`/paquetes/${p.id}`); }}><td className="date-cell">{formatDate(p.date)}</td><td><div className="sender-cell"><span className="package-icon"><Icon name="box" size={18}/></span><Link className="package-detail-link" href={`/paquetes/${p.id}`} aria-label={`Abrir detalle de ${p.sender}, seguimiento ${p.tracking}`}><strong>{p.sender}</strong><span>Ver detalle</span></Link></div></td><td>{p.carrier}</td><td className="tracking">{p.tracking}</td><td><span className="type-badge">{p.type || "Sin identificar"}</span></td><td>{p.category || "Sin identificar"}</td><td>{p.reference || "—"}</td><td>{p.recipient || "—"}</td><td className="notes-cell">{p.notes || "—"}</td><td>{p.hasPhoto ? <button className="secondary-button" onClick={() => { setPhotoLoadError(""); setPhotoPackage(p); }}>Ver etiqueta</button> : "—"}</td><td>{p.registeredBy || "Sin usuario asociado"}</td>{view === "history" && <><td>{p.deletedAt ? <><span className="deleted-badge">Eliminado</span><small className="deleted-date">{formatDate(p.deletedAt)}</small></> : <span className="active-badge">Activo</span>}</td><td>{p.deleteReason || "—"}</td><td>{p.deletedBy || "—"}</td></>}{isAdmin && <td>{!p.deletedAt && <button className="secondary-button" onClick={() => removePackage(p.id)}>Eliminar</button>}</td>}</tr>)}</tbody></table></div>{view === "history" && filtered.length === 0 && <div className="empty-state">No hay paquetes que coincidan con los filtros.</div>}<div className="table-footer">{view === "dashboard" ? "Mostrando los últimos registros" : `${filtered.length} ${filtered.length === 1 ? "resultado" : "resultados"}`}</div></div>}
        <footer>Gestión de paquetes <span>·</span> SIE <span className="footer-right">USO INTERNO</span></footer>
      </main>
      <nav className="mobile-nav" aria-label="Navegación móvil"><button className={view === "dashboard" ? "selected" : ""} onClick={() => setView("dashboard")}><Icon name="grid"/>Panel</button><button onClick={openForm}><span className="mobile-add"><Icon name="plus"/></span>Registrar</button><button className={view === "history" ? "selected" : ""} onClick={() => setView("history")}><Icon name="history"/>Historial</button></nav>
    </div>
    {deleteTarget && <div className="modal-backdrop" onClick={() => { if (!deleting) setDeleteTarget(null); }}><section className="modal delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title" onClick={event => event.stopPropagation()}><div className="modal-heading"><div><div className="eyebrow">HISTORIAL DE PAQUETES</div><h2 id="delete-title">Eliminar paquete</h2><p>El registro y su etiqueta se conservarán en el historial.</p></div><button className="icon-button" type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} aria-label="Cerrar"><Icon name="close"/></button></div><label className="delete-reason-field">Motivo de eliminación<select value={deleteReason} onChange={event => setDeleteReason(event.target.value)} required><option value="" disabled>Selecciona un motivo</option>{deleteReasons.map(reason => <option key={reason}>{reason}</option>)}</select></label>{deleteError && <p className="analysis-message analysis-error" role="alert">{deleteError}</p>}<div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancelar</button><button className="secondary-button danger-button" type="button" onClick={() => void confirmPackageDeletion()} disabled={!deleteReason || deleting}>{deleting ? "Guardando…" : "Confirmar eliminación"}</button></div></section></div>}
    {(passwordOpen || searchParams.get("account") === "password") && (
      <PasswordDialog onDismiss={dismissPassword} />
    )}
    {nameOpen && <NameDialog initialName={profileName} onDismiss={() => setNameOpen(false)} onSaved={() => { setNameOpen(false); router.refresh(); }} />}
    {deliverySheetOpen && <DeliverySheetDialog onClose={() => setDeliverySheetOpen(false)} onCreated={item => { setPackages(current => [item, ...current]); }} />}
    {formOpen && <div className="modal-backdrop" onClick={closeForm}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><div className="eyebrow">NUEVO REGISTRO</div><h2 id="form-title">Registrar paquete</h2><p>Introduce los datos de la recepción.</p></div><button className="icon-button" onClick={closeForm} aria-label="Cerrar formulario"><Icon name="close"/></button></div><form onSubmit={register}><p className="upload-notice">Al seleccionar una imagen, se enviará automáticamente a OpenRouter para analizar la etiqueta.</p><label className="upload-box"><span className="upload-icon"><Icon name="camera" size={22}/></span><strong>{photoName || "Añadir foto de la etiqueta"}</strong><span>Haz una foto o selecciona una imagen <em>· Opcional · Máximo 5 MB</em></span><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" capture="environment" onChange={e => selectPhoto(e.target.files?.[0] || null)}/></label>
    <div className="analysis-actions">{photoFile && <button className="secondary-button" type="button" onClick={() => { if (fileInput.current) fileInput.current.value = ""; selectPhoto(null); }}>Eliminar imagen</button>}{analysisError && photoFile && <button className="secondary-button" type="button" onClick={() => void analyzeLabel(photoFile)}>Reintentar análisis</button>}</div>
    {analyzing && <p className="analysis-message" role="status">Analizando etiqueta… Puedes seguir completando el formulario.</p>}
    {analysisMessage && <p className={analysisError ? "analysis-message analysis-error" : "analysis-message"} role={analysisError ? "alert" : "status"}>{analysisMessage}</p>}
    <p className="upload-notice">La foto se guardará en el bucket privado al confirmar el registro. Solo usuarios autorizados podrán verla.</p>
    <div className="form-grid"><label>Transportista <span>*</span><select name="carrier" required value={fields.carrier} onChange={e => updateField("carrier", e.target.value)}><option value="" disabled>Selecciona un transportista</option>{fields.carrier && !carriers.includes(fields.carrier) && <option value={fields.carrier}>{fields.carrier}</option>}{carriers.map(c => <option key={c}>{c}</option>)}</select></label>
    <label>Remitente <span>*</span><input name="sender" required placeholder="Nombre del remitente" value={fields.sender} onChange={e => updateField("sender", e.target.value)}/></label>
    <label>Número de seguimiento <span>*</span><input name="tracking" required placeholder="Ej. 123456789" value={fields.tracking} onChange={e => updateField("tracking", e.target.value)}/></label>
    <label>Tipo de bulto <span>*</span><select name="type" required value={fields.type} onChange={e => updateField("type", e.target.value)}><option value="" disabled>Selecciona un tipo de bulto</option>{types.map(t => <option key={t}>{t}</option>)}</select></label>
    <label>Categoría del paquete <span>*</span><select name="category" required value={fields.category} onChange={e => updateField("category", e.target.value)}><option value="" disabled>Selecciona una categoría</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
    <label>Referencia del envío o pedido<input name="reference" value={fields.reference} onChange={e => updateField("reference", e.target.value)} /></label>
    <label>Destinatario (según etiqueta)<input name="recipient" value={fields.recipient} onChange={e => updateField("recipient", e.target.value)} /></label>
    <label>Recibido por<input value={receivedBy} readOnly aria-readonly="true" /></label>
    <label className="notes-field">Observaciones<textarea name="notes" rows={3} value={fields.notes} onChange={e => updateField("notes", e.target.value)} /></label></div><div className="date-notice"><Icon name="clock" size={18}/><span>La fecha y hora se añadirán automáticamente al registrar el paquete.</span></div>{saveError && <p className="analysis-message analysis-error" role="alert">{saveError}</p>}<div className="modal-actions"><button className="secondary-button" type="button" onClick={closeForm} disabled={saving}>Cancelar</button><button className="primary-button" type="submit" disabled={saving}><Icon name="plus" size={18}/> {saving ? "Guardando…" : "Registrar paquete"}</button></div></form></section></div>}
    {photoPackage && <div className="modal-backdrop" onClick={() => setPhotoPackage(null)}><section className="modal photo-modal" role="dialog" aria-modal="true" aria-labelledby="photo-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><div className="eyebrow">ETIQUETA ADJUNTA</div><h2 id="photo-title">{photoPackage.sender}</h2><p>{photoPackage.tracking}</p></div><button className="icon-button" onClick={() => setPhotoPackage(null)} aria-label="Cerrar foto"><Icon name="close"/></button></div>{photoLoadError && <p className="analysis-message analysis-error" role="alert">{photoLoadError}</p>}<Image className="package-photo" src={`/api/packages/${photoPackage.id}/photo`} alt={`Etiqueta del paquete ${photoPackage.tracking}`} width={1200} height={800} unoptimized onError={() => setPhotoLoadError("No se ha podido cargar la etiqueta. Comprueba tu sesión y vuelve a intentarlo.")} /></section></div>}
  </div>;
}
