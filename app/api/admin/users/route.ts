import { authorizedUser, userNames, database } from "../../../lib/auth";

export async function GET() {
  const actor = await authorizedUser();
  if (!actor) return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  try {
    const sql = database();
    const users = await sql`SELECT user_id AS id, role, active, created_at AS "createdAt" FROM app_users ORDER BY created_at`;
    const names = await userNames(users.map(user => user.id));
    const links = await sql`SELECT app_user_id FROM zoho_oidc_identity_links WHERE issuer = 'https://accounts.zoho.com' AND client_id = ${process.env.ZOHO_CLIENT_ID || ""}`;
    const linked = new Set(links.map(row => row.app_user_id));
    return Response.json({ users: users.map(user => ({ id: user.id, name: names.get(user.id) || "Nombre no disponible", role: user.role, active: user.active, createdAt: user.createdAt, linked: linked.has(user.id) })) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "No se han podido cargar los usuarios." }, { status: 503 }); }
}

export async function POST(request: Request) {
  const expectedOrigin = typeof process !== "undefined" && process.env.ZOHO_HOSTED_ENABLE === "1" ? process.env.ZOHO_HOSTED_ORIGIN : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const actor = await authorizedUser();
  if (!actor) return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Datos no válidos." }, { status: 400 }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return Response.json({ error: "Datos no válidos." }, { status: 400 });
  const { id, active } = input as Record<string, unknown>;
  if (typeof id !== "string" || !id.trim() || id.length > 200 || typeof active !== "boolean") return Response.json({ error: "Datos no válidos." }, { status: 400 });
  try {
    await database()`SELECT set_app_user_active(${actor.id}, ${id}, ${active})`;
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message.includes("last_admin")) return Response.json({ error: "No se puede desactivar al último usuario con acceso." }, { status: 409 });
    return Response.json({ error: "No se ha podido actualizar el acceso." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const expectedOrigin = typeof process !== "undefined" && process.env.ZOHO_HOSTED_ENABLE === "1" ? process.env.ZOHO_HOSTED_ORIGIN : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const actor = await authorizedUser();
  if (!actor) return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  return Response.json({ error: "Para conservar el historial, retira el acceso sin borrar la cuenta." }, { status: 405 });
}
