import { authorizedUser, userNames, database } from "../../../lib/auth";
const deleteReasons = ["Duplicado", "Error de registro", "Registro de prueba", "Cancelación del envío", "Otro"] as const;

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const expectedOrigin = typeof process !== "undefined" && process.env.ZOHO_HOSTED_ENABLE === "1" ? process.env.ZOHO_HOSTED_ORIGIN : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const user = await authorizedUser();
  if (!user || (user.role !== "admin" && user.role !== "superadmin" && user.role !== "owner")) return Response.json({ error: "Solo un administrador puede eliminar paquetes." }, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: "Identificador no válido." }, { status: 400 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Selecciona un motivo de eliminación válido." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return Response.json({ error: "Selecciona un motivo de eliminación." }, { status: 400 });
  const reason = (payload as Record<string, unknown>).reason;
  if (typeof reason !== "string" || !deleteReasons.includes(reason as typeof deleteReasons[number])) return Response.json({ error: "Selecciona un motivo de eliminación válido." }, { status: 400 });

  try {
    const deleted = await database()`UPDATE packages SET deleted_at = now(), deleted_by = ${user.id}, delete_reason = ${reason}
      WHERE id = ${id} AND deleted_at IS NULL
      AND EXISTS (SELECT 1 FROM app_users WHERE user_id = ${user.id} AND role IN ('admin', 'superadmin', 'owner') AND active)
      RETURNING deleted_at AS "deletedAt", delete_reason AS "deleteReason"`;
    if (!deleted.length) return Response.json({ error: "El paquete no existe, ya estaba eliminado o ya no tienes permiso." }, { status: 404 });
    const names = await userNames([user.id]);
    return Response.json({ ok: true, ...deleted[0], deletedBy: names.get(user.id) || "Usuario" });
  } catch {
    return Response.json({ error: "No se ha podido guardar la eliminación. Comprueba que se haya aplicado la migración 009 y vuelve a intentarlo." }, { status: 503 });
  }
}
