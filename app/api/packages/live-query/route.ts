import { authorizedUser } from "../../../lib/auth";
import { sealPackagesQuery } from "../../../lib/package-realtime";

export async function POST(request: Request) {
  const expectedOrigin = typeof process !== "undefined" && process.env.ZOHO_HOSTED_ENABLE === "1" ? process.env.ZOHO_HOSTED_ORIGIN : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const user = await authorizedUser();
  if (!user) return Response.json({ error: "Acceso no autorizado." }, { status: 401 });
  if (process.env.ZOHO_USE_TEST_LOGIN === "1") return Response.json({ error: "Realtime no está habilitado en esta prueba." }, { status: 503 });

  let expectedUserId: unknown;
  try {
    ({ userId: expectedUserId } = await request.json());
  } catch {
    return Response.json({ error: "La solicitud no es válida." }, { status: 400 });
  }

  // The client must renew the exact same query for the same session owner.
  if (expectedUserId !== user.id) {
    return Response.json({ error: "La sesión ha cambiado. Vuelve a iniciar sesión." }, { status: 401 });
  }

  try {
    const sealedQuery = await sealPackagesQuery(user.id);
    return Response.json(sealedQuery, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not seal the package live query.", error);
    return Response.json({ error: "Las actualizaciones en tiempo real no están disponibles." }, { status: 503 });
  }
}
