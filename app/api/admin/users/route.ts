import { authorizedUser, clerkUserNames, database } from "../../../lib/auth";
import { clerkClient } from "@clerk/nextjs/server";

export async function GET() {
  const actor = await authorizedUser();
  if (!actor || !["admin", "superadmin", "owner"].includes(actor.role)) return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  try {
    const sql = database();
    const users = await sql`SELECT app_users.user_id AS id,
      app_users.role, app_users.active, app_users.created_at AS "createdAt"
      FROM app_users
      ORDER BY app_users.created_at`;
    const authorizedIds = new Set(users.map(user => user.id));
    const client = await clerkClient();
    const clerkUsers = [];
    let offset = 0;
    let totalCount = 0;
    do {
      const page = await client.users.getUserList({ limit: 100, offset });
      clerkUsers.push(...page.data);
      totalCount = page.totalCount;
      offset += page.data.length;
      if (page.data.length === 0) break;
    } while (offset < totalCount);

    const pending = clerkUsers.filter(user => !user.banned && !authorizedIds.has(user.id)).map(user => ({
      id: user.id,
      name: [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.username || user.primaryEmailAddress?.emailAddress || "Nombre no disponible",
      email: user.primaryEmailAddress?.emailAddress || "",
      createdAt: user.createdAt,
    }));
    const clerkNames = await clerkUserNames(users.map(user => user.id));
    return Response.json({ isSuperAdmin: actor.role === "superadmin" || actor.role === "owner", isOwner: actor.role === "owner", users: users.map(user => ({
      id: user.id,
      name: clerkNames.get(user.id) || "Nombre no disponible",
      role: user.role,
      active: user.active,
      createdAt: user.createdAt,
    })), pending }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "No se han podido cargar los usuarios." }, { status: 503 }); }
}

export async function POST(request: Request) {
  const actor = await authorizedUser();
  if (!actor || !["admin", "superadmin", "owner"].includes(actor.role)) return Response.json({ error: "Acceso no autorizado." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Datos no válidos." }, { status: 400 }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return Response.json({ error: "Datos no válidos." }, { status: 400 });
  const { id, role, active } = input as Record<string, unknown>;
  if (typeof id !== "string" || !id.trim() || id.trim().length > 200 || (role !== "admin" && role !== "superadmin") || typeof active !== "boolean") return Response.json({ error: "Comprueba el ID, el rol y el estado." }, { status: 400 });
  if (actor.role === "admin" && (!active || role !== "admin")) return Response.json({ error: "Solo el modo dios puede retirar accesos." }, { status: 403 });
  try {
    const sql = database();
    const existing = await sql`SELECT 1 FROM app_users WHERE user_id = ${id.trim()} LIMIT 1`;
    if (actor.role !== "owner" && existing.length && actor.role === "admin") return Response.json({ error: "Solo el modo dios puede modificar usuarios autorizados." }, { status: 403 });
    if (!existing.length) {
      try {
        const client = await clerkClient();
        await client.users.getUser(id.trim());
      } catch {
        return Response.json({ error: "No se ha podido confirmar la cuenta en Clerk. Comprueba el ID y vuelve a intentarlo." }, { status: 503 });
      }
    }
    await sql`SELECT manage_app_user(${actor.id}, ${id.trim()}, ${role}, ${active})`;
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message.includes("last_admin")) return Response.json({ error: "No puedes desactivar ni cambiar el rol del último administrador activo." }, { status: 409 });
    if (error instanceof Error && error.message.includes("not_authorized")) return Response.json({ error: "Ya no tienes permisos para realizar esta operación." }, { status: 403 });
    return Response.json({ error: "No se ha podido actualizar el usuario." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const actor = await authorizedUser();
  if (!actor || (actor.role !== "superadmin" && actor.role !== "owner")) return Response.json({ error: "Solo el modo dios puede eliminar cuentas." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Datos no válidos." }, { status: 400 }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return Response.json({ error: "Datos no válidos." }, { status: 400 });
  const id = (input as Record<string, unknown>).id;
  if (typeof id !== "string" || !id.trim() || id.trim().length > 200) return Response.json({ error: "El ID de usuario no es válido." }, { status: 400 });

  try {
    const sql = database();
    await sql`SELECT delete_app_user(${actor.id}, ${id})`;
  } catch (error) {
    if (error instanceof Error && error.message.includes("last_admin")) return Response.json({ error: "No puedes eliminar al último administrador activo." }, { status: 409 });
    if (error instanceof Error && error.message.includes("not_authorized")) return Response.json({ error: "Ya no tienes permisos para realizar esta operación." }, { status: 403 });
    return Response.json({ error: "No se ha podido retirar el acceso del usuario. Comprueba que las migraciones 005 y 008 están aplicadas." }, { status: 503 });
  }

  try {
    if (id.startsWith("user_")) {
      const client = await clerkClient();
      await client.users.deleteUser(id);
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "El acceso a la aplicación ya se ha retirado, pero Clerk no confirmó la eliminación. Puedes volver a intentarlo desde las cuentas pendientes." }, { status: 503 });
  }
}
