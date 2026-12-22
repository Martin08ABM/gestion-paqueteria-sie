/** Resolve only a previously verified OIDC subject with an explicit local link. */
export async function resolveZohoOidcIdentity(sql, { issuer, clientId, subject }) {
  if (typeof sql !== 'function' || !['https://accounts.zoho.com', 'https://accounts.zoho.eu'].includes(issuer) ||
      typeof clientId !== 'string' || !clientId || clientId.length > 200 ||
      typeof subject !== 'string' || !subject || subject.length > 255) return null;

  const rows = await sql`SELECT u.user_id AS id, u.role
    FROM zoho_oidc_identity_links AS link
    JOIN app_users AS u ON u.user_id = link.app_user_id
    WHERE link.issuer = ${issuer} AND link.client_id = ${clientId}
      AND link.subject = ${subject} AND u.active = true`;
  const user = rows[0];
  if (!user || typeof user.id !== 'string' || !['admin', 'superadmin', 'owner'].includes(user.role)) return null;
  return { id: user.id, role: user.role };
}
