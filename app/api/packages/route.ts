import { authenticatedUser, authorizedUser, userNames, database } from "../../lib/auth";
import { deletePackagePhoto, uploadPackagePhoto } from "../../lib/object-storage";
import { randomUUID } from "node:crypto";
import { getOptionalLabelImage, readBoundedJson, readBoundedMultipartFormData, UploadTooLargeError } from "../analyze-label/upload.mjs";

const types = ["", "Caja", "Sobre", "Palé", "Otro"];
const categories = ["", "SWAP", "Reparación", "Pedido", "Devolución", "Otra"];
const labels: Record<string, string> = { carrier: "transportista", sender: "remitente", tracking: "número de seguimiento", type: "tipo de bulto", category: "categoría", reference: "referencia", recipient: "destinatario", notes: "observaciones" };
const keys = Object.keys(labels);

function validate(input: unknown): { values?: Record<string, string>; error?: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Los datos del paquete no son válidos." };
  const data = input as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const key of keys) {
    if (data[key] !== undefined && typeof data[key] !== "string") return { error: `El campo ${labels[key]} debe ser texto.` };
    const value = typeof data[key] === "string" ? data[key].trim() : "";
    if (["carrier", "sender", "tracking"].includes(key) && !value) return { error: `El campo ${labels[key]} es obligatorio.` };
    if (value.length > (key === "notes" ? 2000 : 200)) return { error: `El campo ${labels[key]} es demasiado largo.` };
    values[key] = value;
  }
  if (!types.includes(values.type) || !categories.includes(values.category)) return { error: "Selecciona un tipo de bulto y una categoría válidos." };
  return { values };
}

export async function GET() {
  const userId = (await authenticatedUser())?.id;
  if (!userId) return Response.json({ error: "Acceso no autorizado." }, { status: 401 });

  try {
    const rows = await database()`SELECT p.id, p.carrier, p.sender, p.tracking, p.type, p.category, p.reference, p.recipient, p.notes,
      p.registered_by AS "registeredById",
      p.created_at AS date, (p.photo_key IS NOT NULL) AS "hasPhoto",
      p.deleted_at AS "deletedAt", p.deleted_by AS "deletedById", p.delete_reason AS "deleteReason",
      EXISTS (SELECT 1 FROM app_users WHERE user_id = ${userId} AND active = true AND role IN ('owner', 'superadmin', 'admin')) AS authorized
      FROM (SELECT 1) AS seed
      LEFT JOIN LATERAL (
        SELECT p.id, p.carrier, p.sender, p.tracking, p.type, p.category, p.reference, p.recipient, p.notes,
          p.registered_by, p.created_at, p.photo_key, p.deleted_at, p.deleted_by, p.delete_reason
        FROM packages p
        ORDER BY p.created_at DESC, p.id DESC
      ) p ON true`;
    if (!rows[0]?.authorized) return Response.json({ error: "Acceso no autorizado." }, { status: 401 });
    const packages = rows.filter(row => row.id);
    const namesById = await userNames(packages.flatMap(row => [row.registeredById, row.deletedById]));
    return Response.json(packages.map(row => ({
      id: row.id,
      carrier: row.carrier,
      sender: row.sender,
      tracking: row.tracking,
      type: row.type,
      category: row.category,
      reference: row.reference,
      recipient: row.recipient,
      notes: row.notes,
      registeredBy: namesById.get(row.registeredById) || (row.registeredById ? "Usuario" : "Sin usuario asociado"),
      date: row.date,
      hasPhoto: row.hasPhoto,
      deletedAt: row.deletedAt,
      deletedBy: row.deletedById ? namesById.get(row.deletedById) || "Usuario" : null,
      deleteReason: row.deleteReason,
    })), { headers: { "Cache-Control": "private, no-store" } });
  } catch { return Response.json({ error: "No se puede acceder a la base de datos. Comprueba la configuración y las migraciones, y vuelve a intentarlo." }, { status: 503 }); }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const expectedOrigin = typeof process !== "undefined" && process.env.ZOHO_HOSTED_ENABLE === "1" ? process.env.ZOHO_HOSTED_ORIGIN : new URL(request.url).origin;
  if (!origin || origin !== expectedOrigin) return Response.json({ error: "Origen no permitido." }, { status: 403 });

  const user = await authorizedUser();
  if (!user) return Response.json({ error: "Acceso no autorizado." }, { status: 401 });

  let input: unknown;
  let image: File | null = null;
  try {
    if (/^multipart\/form-data\s*;/i.test(request.headers.get("content-type") || "")) {
      const form = await readBoundedMultipartFormData(request);
      const raw = form.get("package");
      if (typeof raw !== "string") return Response.json({ error: "Los datos del paquete no son válidos." }, { status: 400 });
      input = JSON.parse(raw);
      image = getOptionalLabelImage(form);
    } else if (/^application\/json\s*(?:;|$)/i.test(request.headers.get("content-type") || "")) {
      input = await readBoundedJson(request);
    } else {
      return Response.json({ error: "Tipo de contenido no admitido." }, { status: 415 });
    }
  } catch (cause) {
    if (cause instanceof UploadTooLargeError) return Response.json({ error: cause.message }, { status: 413 });
    return Response.json({ error: cause instanceof Error ? cause.message : "Los datos enviados no son válidos." }, { status: 400 });
  }
  const { values, error } = validate(input);
  if (!values) return Response.json({ error }, { status: 400 });
  if (process.env.ZOHO_USE_TEST_LOGIN === "1" && image) return Response.json({ error: "Las fotos aún no están disponibles en la prueba aislada." }, { status: 403 });

  const id = randomUUID();
  const extension = image?.type === "image/jpeg" ? "jpg" : image?.type.split("/")[1];
  const photoKey = image ? `packages/${id}/label.${extension}` : null;
  if (image && photoKey) {
    try { await uploadPackagePhoto(photoKey, new Uint8Array(await image.arrayBuffer()), image.type); }
    catch { return Response.json({ error: "No se ha podido guardar la foto en el almacenamiento privado. El paquete no se ha registrado; inténtalo de nuevo." }, { status: 503 }); }
  }

  try {
    const rows = await database()`INSERT INTO packages (id, carrier, sender, tracking, type, category, reference, recipient, notes, registered_by, photo_key)
      SELECT ${id}, ${values.carrier}, ${values.sender}, ${values.tracking}, ${values.type}, ${values.category}, ${values.reference}, ${values.recipient}, ${values.notes}, ${user.id}, ${photoKey}
      FROM app_users WHERE user_id = ${user.id} AND active = true AND role IN ('owner', 'superadmin', 'admin')
      RETURNING id, carrier, sender, tracking, type, category, reference, recipient, notes, created_at AS date, (photo_key IS NOT NULL) AS "hasPhoto", NULL::timestamptz AS "deletedAt", NULL::text AS "deletedBy", NULL::text AS "deleteReason"`;
    if (!rows.length) {
      if (photoKey) {
        try { await deletePackagePhoto(photoKey); }
        catch { console.error("Package photo cleanup failed after authorization was revoked."); }
      }
      return Response.json({ error: "Acceso no autorizado." }, { status: 401 });
    }
    const names = await userNames([user.id]);
    return Response.json({ ...rows[0], registeredBy: names.get(user.id) || "Usuario" }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    let cleanupFailed = false;
    if (photoKey) {
      try { await deletePackagePhoto(photoKey); }
      catch { cleanupFailed = true; console.error("Package photo cleanup failed after database insert failure."); }
    }
    return Response.json({ error: cleanupFailed
      ? "No se ha podido guardar el paquete. No se creó el registro, pero la limpieza de la foto quedó pendiente; avisa a un administrador antes de reintentar."
      : "No se ha podido guardar el paquete. No se creó el registro; vuelve a intentarlo." }, { status: 503 });
  }
}
