"use client";

import { useRef, useState } from "react";

type PackageFields = {
  carrier: string;
  sender: string;
  tracking: string;
  type: string;
  category: string;
  reference: string;
  recipient: string;
  notes: string;
};

type Draft = PackageFields & { key: string; saved: boolean };
type CreatedPackage = PackageFields & {
  id: string;
  date: string;
  registeredBy: string | null;
  hasPhoto: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  deleteReason: string | null;
};

const carriers = ["SEUR", "Correos Express", "Correos", "MRW", "DHL", "UPS", "Otro"];
const types = ["Caja", "Sobre", "Palé", "Otro"];
const categories = ["SWAP", "Reparación", "Pedido", "Devolución", "Otra"];
const fields: Array<{ key: keyof PackageFields; label: string; required?: boolean }> = [
  { key: "carrier", label: "Transportista", required: true },
  { key: "sender", label: "Remitente", required: true },
  { key: "tracking", label: "Seguimiento", required: true },
  { key: "type", label: "Tipo de bulto" },
  { key: "category", label: "Categoría" },
  { key: "reference", label: "Referencia" },
  { key: "recipient", label: "Destinatario" },
  { key: "notes", label: "Observaciones" },
];

function makeDraft(value: Partial<PackageFields> = {}): Draft {
  return {
    key: crypto.randomUUID(),
    carrier: value.carrier || "",
    sender: value.sender || "",
    tracking: value.tracking || "",
    type: value.type || "",
    category: value.category || "",
    reference: value.reference || "",
    recipient: value.recipient || "",
    notes: value.notes || "",
    saved: false,
  };
}

export default function DeliverySheetDialog({ onClose, onCreated }: {
  onClose: () => void;
  onCreated: (item: CreatedPackage) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<File | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function analyze() {
    if (!image || analyzing || saving) return;
    setError("");
    setMessage("");
    setDrafts([]);
    setAnalyzing(true);
    try {
      const body = new FormData();
      body.append("image", image, image.name);
      const response = await fetch("/api/analyze-delivery-sheet", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se ha podido analizar la hoja.");
      const rows = Array.isArray(result.packages) ? result.packages as Partial<PackageFields>[] : [];
      if (!rows.length) throw new Error("No se detectaron paquetes. Prueba con otra foto más nítida.");
      setDrafts(rows.map(makeDraft));
      setMessage(typeof result.notice === "string" ? result.notice : `Se han detectado ${rows.length} ${rows.length === 1 ? "paquete" : "paquetes"}. Revisa los datos antes de guardarlos.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se ha podido analizar la hoja.");
    } finally {
      setAnalyzing(false);
    }
  }

  function update(key: string, field: keyof PackageFields, value: string) {
    setDrafts(current => current.map(item => item.key === key ? { ...item, [field]: value } : item));
  }

  async function save() {
    if (!image || saving) return;
    const pending = drafts.filter(item => !item.saved);
    const invalid = pending.find(item => !item.carrier.trim() || !item.sender.trim() || !item.tracking.trim());
    if (invalid) {
      setError("Completa transportista, remitente y número de seguimiento en cada paquete antes de guardar.");
      return;
    }
    setError("");
    setSaving(true);
    let savedCount = 0;
    try {
      for (const draft of pending) {
        const body = new FormData();
        const values = Object.fromEntries(fields.map(({ key }) => [key, draft[key]])) as PackageFields;
        body.append("package", JSON.stringify(values));
        body.append("image", image, image.name);
        const response = await fetch("/api/packages", { method: "POST", body });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "No se ha podido guardar el paquete.");
        setDrafts(current => current.map(item => item.key === draft.key ? { ...item, saved: true } : item));
        onCreated(result as CreatedPackage);
        savedCount += 1;
      }
      onClose();
    } catch (cause) {
      setMessage(savedCount ? `Se guardaron ${savedCount} paquetes. Puedes reintentar los que quedan sin guardar.` : "");
      setError(cause instanceof Error ? cause.message : "No se han podido guardar todos los paquetes.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="modal-backdrop" onClick={() => { if (!saving && !analyzing) onClose(); }}>
    <section className="modal delivery-sheet-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-sheet-title" onClick={event => event.stopPropagation()}>
      <div className="modal-heading">
        <div><div className="eyebrow">REGISTRO MÚLTIPLE</div><h2 id="delivery-sheet-title">Leer hoja de entrega</h2><p>Detecta los paquetes del documento y revisa cada registro antes de guardarlo.</p></div>
        <button className="icon-button" type="button" onClick={onClose} disabled={saving || analyzing} aria-label="Cerrar">×</button>
      </div>
      <input ref={fileInput} className="delivery-sheet-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" capture="environment" onChange={event => { setImage(event.target.files?.[0] || null); event.currentTarget.value = ""; setDrafts([]); setError(""); setMessage(""); }} />
      <div className="delivery-sheet-upload">
        <div><strong>{image?.name || "Selecciona una foto o escaneo"}</strong><span>JPEG, PNG, WebP o GIF · Máximo 5 MB</span></div>
        <button className="secondary-button" type="button" onClick={() => fileInput.current?.click()} disabled={analyzing || saving}>{image ? "Cambiar imagen" : "Elegir imagen"}</button>
      </div>
      <p className="upload-notice">La imagen se enviará a OpenRouter para extraer los datos. Al guardar, quedará adjunta a cada paquete detectado.</p>
      <div className="modal-actions delivery-sheet-actions">
        <button className="primary-button" type="button" onClick={() => void analyze()} disabled={!image || analyzing || saving}>{analyzing ? "Analizando hoja…" : "Analizar hoja"}</button>
      </div>
      {message && <p className="analysis-message" role="status">{message}</p>}
      {error && <p className="analysis-message analysis-error" role="alert">{error}</p>}
      {drafts.length > 0 && <>
        <div className="delivery-sheet-list-heading"><strong>Paquetes detectados</strong><span>{drafts.filter(item => item.saved).length}/{drafts.length} guardados</span></div>
        <div className="delivery-sheet-list">{drafts.map((draft, index) => <fieldset className="delivery-package-card" key={draft.key} disabled={draft.saved || saving}>
          <legend><span>Paquete {index + 1}</span>{draft.saved && <span className="active-badge">Guardado</span>}</legend>
          <div className="delivery-package-fields">{fields.map(field => <label key={field.key}>{field.label}{field.required && <span> *</span>}
            {field.key === "carrier" || field.key === "type" || field.key === "category" ? <select required={field.required} value={draft[field.key]} onChange={event => update(draft.key, field.key, event.target.value)}>
              <option value="">{field.key === "carrier" ? "Selecciona transportista" : "Sin identificar"}</option>
              {(field.key === "carrier" ? carriers : field.key === "type" ? types : categories).map(option => <option key={option}>{option}</option>)}
            </select> : <input required={field.required} value={draft[field.key]} onChange={event => update(draft.key, field.key, event.target.value)} />}
          </label>)}</div>
        </fieldset>)}</div>
        <div className="modal-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancelar</button><button className="primary-button" type="button" onClick={() => void save()} disabled={saving || analyzing || drafts.every(item => item.saved)}>{saving ? "Guardando paquetes…" : `Guardar ${drafts.filter(item => !item.saved).length} paquetes`}</button></div>
      </>}
    </section>
  </div>;
}
