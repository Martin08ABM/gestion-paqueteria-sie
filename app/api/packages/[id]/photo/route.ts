import { authorizedUser, database } from "../../../../lib/auth";
import { downloadPackagePhoto } from "../../../../lib/object-storage";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizedUser();
  if (!user) return Response.json({ error: "Acceso no autorizado." }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: "Paquete no encontrado." }, { status: 404 });
  try {
    const rows = await database()`SELECT photo_key FROM packages WHERE id = ${id}`;
    const key = rows[0]?.photo_key;
    if (typeof key !== "string" || !new RegExp(`^packages/${id}/label\\.(jpg|png|webp|gif)$`, "i").test(key)) return Response.json({ error: "La foto no está disponible." }, { status: 404 });
    const photo = await downloadPackagePhoto(key);
    const contentType = allowedTypes.has(photo.contentType) ? photo.contentType : "application/octet-stream";
    const responseBytes = new Uint8Array(photo.bytes.byteLength);
    responseBytes.set(photo.bytes);
    return new Response(new Blob([responseBytes.buffer]), { headers: {
      "Content-Type": contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Referrer-Policy": "no-referrer",
    } });
  } catch {
    return Response.json({ error: "No se ha podido recuperar la foto." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
