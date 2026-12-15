import { authorizedUser, database } from "../../../lib/auth";
import { deletePackagePhoto, downloadPackagePhoto, uploadPackagePhoto } from "../../../lib/object-storage";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizedUser();
  if (!user || (user.role !== "admin" && user.role !== "superadmin")) return Response.json({ error: "Solo un administrador puede eliminar paquetes." }, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: "Identificador no válido." }, { status: 400 });
  try {
    const sql = database();
    const found = await sql`SELECT photo_key FROM packages WHERE id = ${id} AND EXISTS (SELECT 1 FROM app_users WHERE user_id = ${user.id} AND role IN ('admin', 'superadmin') AND active)`;
    if (!found.length) return Response.json({ error: "El paquete no existe o ya no tienes permiso." }, { status: 404 });
    const key = typeof found[0].photo_key === "string" ? found[0].photo_key : null;
    if (key && !new RegExp(`^packages/${id}/label\\.(jpg|png|webp|gif)$`, "i").test(key)) return Response.json({ error: "La referencia de la foto no es válida; el paquete se conserva." }, { status: 409 });
    let backup: Uint8Array | null = null;
    let contentType = "image/jpeg";
    if (key) {
      try {
        const photo = await downloadPackagePhoto(key);
        backup = photo.bytes;
        contentType = photo.contentType;
        if (backup.byteLength > MAX_IMAGE_BYTES) return Response.json({ error: "La foto asociada excede el límite esperado; el paquete se conserva." }, { status: 409 });
      } catch {
        return Response.json({ error: "No se ha podido verificar la foto. El paquete se conserva y no se ha eliminado." }, { status: 503 });
      }
      try { await deletePackagePhoto(key); }
      catch { return Response.json({ error: "No se ha podido eliminar la foto privada. El paquete se conserva." }, { status: 503 }); }
    }
    try {
      const deleted = await sql`DELETE FROM packages WHERE id = ${id} AND EXISTS (SELECT 1 FROM app_users WHERE user_id = ${user.id} AND role IN ('admin', 'superadmin') AND active) RETURNING id`;
      if (!deleted.length) throw new Error("package delete rejected");
      return Response.json({ ok: true });
    } catch {
      if (key && backup) {
        try { await uploadPackagePhoto(key, backup, contentType); }
        catch { console.error("Package photo restore failed after database delete failure."); }
      }
      return Response.json({ error: "No se ha podido eliminar el paquete. Se ha intentado restaurar su foto; vuelve a intentarlo." }, { status: 503 });
    }
  } catch {
    return Response.json({ error: "No se ha podido eliminar el paquete." }, { status: 503 });
  }
}
