"use client";

import { useMemo, useState, useRef, useEffect, type FormEvent, type ReactNode } from "react";

type Package = { id: string; sender: string; carrier: string; tracking: string; type: string; date: string; photo?: string };
const examples: Package[] = [
  { id: "1", sender: "Amazon EU", carrier: "SEUR", tracking: "SEUR-78459201", type: "Caja", date: "2026-03-20T10:42:00" },
  { id: "2", sender: "Papelería Central", carrier: "Correos Express", tracking: "CEX-34981267", type: "Sobre", date: "2026-03-20T09:18:00" },
  { id: "3", sender: "Distribuciones García", carrier: "MRW", tracking: "MRW-57209834", type: "Caja", date: "2026-03-19T16:35:00" },
  { id: "4", sender: "Tech Supplies", carrier: "DHL", tracking: "DHL-90127654", type: "Paquete", date: "2026-03-19T12:06:00" },
  { id: "5", sender: "Oficina Store", carrier: "Correos", tracking: "COR-12876345", type: "Sobre", date: "2026-03-18T11:24:00" },
];
const carriers = ["SEUR", "Correos Express", "Correos", "MRW", "DHL", "UPS", "Otro"];
const types = ["Caja", "Sobre", "Paquete", "Otro"];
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

export default function Home() {
  const [packages, setPackages] = useState<Package[]>(examples);
  const [view, setView] = useState<"dashboard" | "history">("dashboard");
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [carrier, setCarrier] = useState("");
  const [type, setType] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [fields, setFields] = useState({ carrier: "", type: "", sender: "", tracking: "" });
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState("");
  const [analysisError, setAnalysisError] = useState(false);
  const analysisRequest = useRef<AbortController | null>(null);
  const photoReader = useRef<FileReader | null>(null);
  useEffect(() => () => { analysisRequest.current?.abort(); photoReader.current?.abort(); }, []);
  const [notice, setNotice] = useState(false);
  const filtered = useMemo(() => packages.filter(p => `${p.sender} ${p.tracking} ${p.carrier} ${p.type}`.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")) && (!carrier || p.carrier === carrier) && (!type || p.type === type)), [packages, query, carrier, type]);
  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const item: Package = { id: crypto.randomUUID(), sender: String(data.get("sender")).trim(), carrier: String(data.get("carrier")), tracking: String(data.get("tracking")).trim(), type: String(data.get("type")), date: new Date().toISOString(), photo };
    if (!item.sender || !item.tracking) return;
    setPackages(current => [item, ...current]); closeForm(); setView("dashboard"); setNotice(true);
  }
  function closeForm() {
    analysisRequest.current?.abort(); analysisRequest.current = null;
    photoReader.current?.abort(); photoReader.current = null;
    setAnalyzing(false); setAnalysisMessage(""); setAnalysisError(false);
    setPhoto(""); setPhotoName(""); setPhotoFile(null);
    setFields({ carrier: "", type: "", sender: "", tracking: "" });
    setFormOpen(false);
  }
  function openForm() { setNotice(false); setFormOpen(true); }
  async function analyzeLabel() {
    if (!photoFile) return;
    const controller = new AbortController();
    analysisRequest.current = controller;
    setAnalyzing(true); setAnalysisMessage(""); setAnalysisError(false);
    const body = new FormData(); body.append("image", photoFile);
    try {
      const response = await fetch("/api/analyze-label", { method: "POST", body, signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se ha podido analizar la etiqueta.");
      setFields(current => ({
        carrier: current.carrier || (typeof result.carrier === "string" ? result.carrier : ""),
        type: current.type || (typeof result.type === "string" ? result.type : ""),
        sender: current.sender || (typeof result.sender === "string" ? result.sender : ""),
        tracking: current.tracking || (typeof result.tracking === "string" ? result.tracking : ""),
      }));
      setAnalysisMessage("Análisis terminado. Revisa los datos y completa los campos vacíos.");
    } catch (error) {
      if (controller.signal.aborted) return;
      setAnalysisError(true);
      setAnalysisMessage(error instanceof Error ? error.message : "No se ha podido conectar. Completa el formulario manualmente.");
    } finally {
      if (analysisRequest.current === controller) { analysisRequest.current = null; setAnalyzing(false); }
    }
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Icon name="box" size={23}/></div><div><strong>SIE <span>Paquetes</span></strong><small>GESTIÓN INTERNA</small></div></div>
      <div className="nav-label">MENÚ PRINCIPAL</div>
      <nav aria-label="Navegación principal"><button className={view === "dashboard" ? "nav-item active" : "nav-item"} onClick={() => setView("dashboard")}><Icon name="grid" size={18}/> Panel principal</button><button className={view === "history" ? "nav-item active" : "nav-item"} onClick={() => setView("history")}><Icon name="history" size={18}/> Historial</button></nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><span className="note-icon"><Icon name="info" size={17}/></span><div><strong>Entorno de prueba</strong><p>Los datos no se guardan al recargar la página.</p></div></div><div className="profile"><div className="avatar">S</div><div><strong>Equipo SIE</strong><small>Gestión de paquetes</small></div></div></div>
    </aside>
    <div className="main-area"><header className="topbar"><div className="mobile-brand"><span className="brand-mark"><Icon name="box" size={19}/></span><strong>SIE Paquetes</strong></div><div className="breadcrumb">Gestión de paquetes <span>/</span> <strong>{view === "dashboard" ? "Panel principal" : "Historial"}</strong></div><div className="top-right"><span className="online-dot"/> ESPACIO INTERNO <div className="avatar small">S</div></div></header>
      <main className="content"><div className="demo-banner"><Icon name="info" size={17}/><span><strong>Modo demostración.</strong> Los datos son de prueba y no persisten al recargar la página.</span></div>
        <div className="page-heading"><div><div className="eyebrow">RECEPCIÓN DE PAQUETES</div><h1>{view === "dashboard" ? "Panel principal" : "Historial de paquetes"}</h1><p>{view === "dashboard" ? "Toda la actividad de recepción, de un vistazo." : "Consulta y encuentra los paquetes registrados."}</p></div><button className="primary-button" onClick={openForm}><Icon name="plus" size={19}/> Registrar paquete</button></div>
        {notice && <div className="success-message" role="status"><Icon name="check" size={18}/> Paquete registrado correctamente en esta sesión.<button onClick={() => setNotice(false)} aria-label="Cerrar aviso"><Icon name="close" size={16}/></button></div>}
        {view === "dashboard" && <><div className="overview"><div><div className="overview-icon"><Icon name="box" size={23}/></div><div><span className="stat-label">PAQUETES REGISTRADOS</span><div className="stat-number">{packages.length.toString().padStart(2, "0")}</div><span className="stat-foot">En esta sesión de prueba</span></div></div><div className="overview-decoration"><span></span><span></span><span></span></div></div><div className="section-heading"><div><div className="eyebrow">ACTIVIDAD RECIENTE</div><h2>Últimos paquetes</h2><p>Los registros más recientes aparecen aquí.</p></div><button className="text-button" onClick={() => setView("history")}>Ver historial completo <Icon name="arrow" size={17}/></button></div></>}
        {view === "history" && <div className="filters"><label className="search-box"><Icon name="search" size={18}/><span className="sr-only">Buscar paquetes</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar remitente o seguimiento..." /></label><label><span className="sr-only">Filtrar por transportista</span><select value={carrier} onChange={e => setCarrier(e.target.value)}><option value="">Todos los transportistas</option>{[...new Set([...carriers, ...packages.map(p => p.carrier)])].map(c => <option key={c}>{c}</option>)}</select></label><label><span className="sr-only">Filtrar por tipo</span><select value={type} onChange={e => setType(e.target.value)}><option value="">Todos los tipos</option>{types.map(t => <option key={t}>{t}</option>)}</select></label></div>}
        <div className="table-card"><div className="table-top"><div><span className="list-title">{view === "dashboard" ? "Registros recientes" : "Todos los registros"}</span><span className="count-badge">{view === "dashboard" ? Math.min(packages.length, 5) : filtered.length}</span></div><span className="table-caption">Ordenados por fecha de registro</span></div><div className="table-scroll"><table><thead><tr><th>REMITENTE</th><th>TRANSPORTISTA</th><th>Nº DE SEGUIMIENTO</th><th>TIPO</th><th>FECHA DE REGISTRO</th></tr></thead><tbody>{(view === "dashboard" ? packages.slice(0, 5) : filtered).map(p => <tr key={p.id}><td><div className="sender-cell"><span className="package-icon"><Icon name="box" size={18}/></span><strong>{p.sender}</strong></div></td><td>{p.carrier}</td><td className="tracking">{p.tracking}</td><td><span className="type-badge">{p.type}</span></td><td className="date-cell">{formatDate(p.date)}</td></tr>)}</tbody></table></div>{view === "history" && filtered.length === 0 && <div className="empty-state">No hay paquetes que coincidan con los filtros.</div>}<div className="table-footer">{view === "dashboard" ? "Mostrando los últimos registros" : `${filtered.length} ${filtered.length === 1 ? "resultado" : "resultados"}`}</div></div>
        <footer>Gestión de paquetes <span>·</span> SIE <span className="footer-right">USO INTERNO</span></footer>
      </main>
      <nav className="mobile-nav" aria-label="Navegación móvil"><button className={view === "dashboard" ? "selected" : ""} onClick={() => setView("dashboard")}><Icon name="grid"/>Panel</button><button onClick={openForm}><span className="mobile-add"><Icon name="plus"/></span>Registrar</button><button className={view === "history" ? "selected" : ""} onClick={() => setView("history")}><Icon name="history"/>Historial</button></nav>
    </div>
    {formOpen && <div className="modal-backdrop" onClick={closeForm}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><div className="eyebrow">NUEVO REGISTRO</div><h2 id="form-title">Registrar paquete</h2><p>Introduce los datos de la recepción.</p></div><button className="icon-button" onClick={closeForm} aria-label="Cerrar formulario"><Icon name="close"/></button></div><form onSubmit={register}><label className="upload-box"><span className="upload-icon"><Icon name="camera" size={22}/></span><strong>{photoName || "Añadir foto de la etiqueta"}</strong><span>Haz una foto o selecciona una imagen <em>· Opcional · Máximo 5 MB</em></span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" capture="environment" onChange={e => { const file = e.target.files?.[0] || null; analysisRequest.current?.abort(); analysisRequest.current = null; photoReader.current?.abort(); setAnalyzing(false); setAnalysisMessage(""); setPhotoFile(file); setPhotoName(file?.name || ""); setPhoto(""); if (!file) return; const reader = new FileReader(); photoReader.current = reader; reader.onload = () => setPhoto(String(reader.result)); reader.readAsDataURL(file); }}/></label>
    <div className="analysis-actions"><button className="secondary-button" type="button" disabled={!photoFile || analyzing} onClick={analyzeLabel}>{analyzing ? "Analizando etiqueta…" : "Analizar etiqueta"}</button><span>La foto se enviará a OpenRouter para su análisis.</span></div>
    {analysisMessage && <p className={analysisError ? "analysis-message analysis-error" : "analysis-message"} role={analysisError ? "alert" : "status"}>{analysisMessage}</p>}
    <div className="form-grid"><label>Transportista <span>*</span><select name="carrier" required value={fields.carrier} onChange={e => setFields({ ...fields, carrier: e.target.value })}><option value="" disabled>Selecciona un transportista</option>{fields.carrier && !carriers.includes(fields.carrier) && <option value={fields.carrier}>{fields.carrier}</option>}{carriers.map(c => <option key={c}>{c}</option>)}</select></label><label>Tipo de paquete <span>*</span><select name="type" required value={fields.type} onChange={e => setFields({ ...fields, type: e.target.value })}><option value="" disabled>Selecciona un tipo</option>{types.map(t => <option key={t}>{t}</option>)}</select></label><label>Remitente <span>*</span><input name="sender" required placeholder="Nombre del remitente" value={fields.sender} onChange={e => setFields({ ...fields, sender: e.target.value })}/></label><label>Número de seguimiento <span>*</span><input name="tracking" required placeholder="Ej. 123456789" value={fields.tracking} onChange={e => setFields({ ...fields, tracking: e.target.value })}/></label></div><div className="date-notice"><Icon name="clock" size={18}/><span>La fecha y hora se añadirán automáticamente al registrar el paquete.</span></div><div className="modal-actions"><button className="secondary-button" type="button" onClick={closeForm}>Cancelar</button><button className="primary-button" type="submit"><Icon name="plus" size={18}/> Registrar paquete</button></div></form></section></div>}
  </div>;
}
