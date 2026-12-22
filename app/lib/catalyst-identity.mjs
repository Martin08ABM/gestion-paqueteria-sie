/**
 * Resolve a verified Catalyst user against explicit links and active app users.
 * This function does not validate tokens: callers must first verify the user's
 * identity with the provider and obtain project/environment from server config.
 */
export async function resolveCatalystIdentity(sql, { projectId, environment, catalystUserId }) {
  if (typeof sql !== 'function' || typeof projectId !== 'string' || !/^\d+$/.test(projectId) ||
      !['Development', 'Production'].includes(environment) || typeof catalystUserId !== 'string' || !/^\d+$/.test(catalystUserId)) return null;

  const rows = await sql`SELECT u.user_id AS id, u.role
    FROM catalyst_identity_links AS link
    JOIN app_users AS u ON u.user_id = link.app_user_id
    WHERE link.project_id = ${projectId} AND link.environment = ${environment}
      AND link.catalyst_user_id = ${catalystUserId} AND u.active = true`;
  const user = rows[0];
  if (!user || typeof user.id !== 'string' || !['admin', 'superadmin', 'owner'].includes(user.role)) return null;
  return { id: user.id, role: user.role };
}
