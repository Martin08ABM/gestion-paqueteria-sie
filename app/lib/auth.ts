import { auth as clerkAuth, clerkClient } from "@clerk/nextjs/server";
import { neon } from "@neondatabase/serverless";

export type AppRole = "admin" | "companion";
export type AppUser = { id: string; role: AppRole | null };

export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Base de datos no configurada");
  return neon(process.env.DATABASE_URL);
}

export async function authenticatedUser(): Promise<AppUser | null> {
  try {
    const { userId } = await clerkAuth();
    if (!userId) return null;
    const sql = database();
    const rows = await sql`SELECT role FROM app_users WHERE user_id = ${userId} AND active = true`;
    const role = rows[0]?.role === "admin" || rows[0]?.role === "companion" ? rows[0].role as AppRole : null;
    return { id: userId, role };
  } catch {
    return null;
  }
}

export async function authorizedUser(): Promise<(AppUser & { role: AppRole }) | null> {
  const user = await authenticatedUser();
  return user?.role ? user as AppUser & { role: AppRole } : null;
}

export async function clerkUserNames(userIds: Array<string | null | undefined>) {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id?.startsWith("user_"))))];
  const names = new Map<string, string>();
  if (!ids.length) return names;

  try {
    const client = await clerkClient();
    await Promise.all(ids.map(async id => {
      try {
        const user = await client.users.getUser(id);
        const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
        names.set(id, name || user.username || user.primaryEmailAddress?.emailAddress || "Nombre no disponible");
      } catch {
        names.set(id, "Nombre no disponible");
      }
    }));
  } catch {
    for (const id of ids) names.set(id, "Nombre no disponible");
  }

  return names;
}
