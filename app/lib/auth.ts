import { auth as clerkAuth, clerkClient } from "@clerk/nextjs/server";
import { neon } from "@neondatabase/serverless";

export type AppRole = "superadmin" | "admin" | "companion";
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
    const role = rows[0]?.role === "superadmin" || rows[0]?.role === "admin" || rows[0]?.role === "companion" ? rows[0].role as AppRole : null;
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
    // Fetch names in batches instead of making one Clerk API request per user.
    // Clerk accepts up to 100 IDs in a user list query.
    const batches: string[][] = [];
    for (let index = 0; index < ids.length; index += 100) batches.push(ids.slice(index, index + 100));
    await Promise.all(batches.map(async batch => {
      try {
        const { data } = await client.users.getUserList({ userId: batch, limit: batch.length });
        for (const user of data) {
          const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
          names.set(user.id, name || user.username || user.primaryEmailAddress?.emailAddress || "Nombre no disponible");
        }
      } catch {
        for (const id of batch) names.set(id, "Nombre no disponible");
      }
    }));
    for (const id of ids) if (!names.has(id)) names.set(id, "Nombre no disponible");
  } catch {
    for (const id of ids) names.set(id, "Nombre no disponible");
  }

  return names;
}
