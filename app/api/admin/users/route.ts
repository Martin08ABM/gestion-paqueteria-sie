import { authorizedUser, database } from "../../../lib/auth";

export async function GET() {
  const actor = await authorizedUser();
  if (!actor || actor.role !== "admin") return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  try {
    const sql = database();
    const users = await sql`SELECT app_users.user_id AS id,
      COALESCE(NULLIF(BTRIM(auth_user.name), ''), NULLIF(BTRIM(auth_user.email), ''), 'Nombre no disponible') AS name,
      app_users.role, app_users.active, app_users.created_at AS "createdAt"
      FROM app_users
      LEFT JOIN neon_auth."user" AS auth_user ON auth_user.id::text = app_users.user_id
      ORDER BY app_users.created_at`;
    return Response.json(users, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "No se han podido cargar los usuarios." }, { status: 503 }); }
}

export async function POST(request: Request) {
  const actor = await authorizedUser();
  if (!actor || actor.role !== "admin") return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Datos no válidos." }, { status: 400 }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return Response.json({ error: "Datos no válidos." }, { status: 400 });
  const { id, role, active } = input as Record<string, unknown>;
  if (typeof id !== "string" || !id.trim() || id.trim().length > 200 || (role !== "admin" && role !== "companion") || typeof active !== "boolean") return Response.json({ error: "Comprueba el ID, el rol y el estado." }, { status: 400 });
  try {
    const sql = database();
    await sql`SELECT manage_app_user(${actor.id}, ${id.trim()}, ${role}, ${active})`;
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message.includes("last_admin")) return Response.json({ error: "No puedes desactivar ni cambiar el rol del último administrador activo." }, { status: 409 });
    if (error instanceof Error && error.message.includes("not_authorized")) return Response.json({ error: "Ya no tienes permisos para realizar esta operación." }, { status: 403 });
    return Response.json({ error: "No se ha podido actualizar el usuario." }, { status: 503 });
  }
}
