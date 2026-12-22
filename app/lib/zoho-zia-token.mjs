const ACCOUNT_HOSTS = new Set(['accounts.zoho.com', 'accounts.zoho.eu', 'accounts.zoho.in', 'accounts.zoho.com.au', 'accounts.zoho.jp', 'accounts.zohocloud.ca', 'accounts.zohocloud.sa']);

export class ZiaConfigurationError extends Error {}

/** Server-only token provider. One instance caches tokens and coalesces refreshes. */
export function createZiaTokenProvider(config, fetchImpl = fetch) {
  let url;
  try { url = new URL(config.accountsOrigin); } catch { throw new ZiaConfigurationError('Configuración de Zoho incompleta.'); }
  if (url.protocol !== 'https:' || !ACCOUNT_HOSTS.has(url.hostname) || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      ![config.clientId, config.clientSecret, config.refreshToken].every(value => typeof value === 'string' && value.trim())) {
    throw new ZiaConfigurationError('Configuración de Zoho incompleta.');
  }
  let token = '';
  let validUntil = 0;
  let pending;
  return async function getAccessToken() {
    if (token && Date.now() < validUntil) return token;
    if (pending) return pending;
    pending = (async () => {
      const body = new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: config.refreshToken, grant_type: 'refresh_token' });
      let response;
      try {
        response = await fetchImpl(new URL('/oauth/v2/token', url), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, redirect: 'error', signal: AbortSignal.timeout(15000) });
      } catch { throw new ZiaConfigurationError('No se pudo conectar con Zoho.'); }
      if (!response.ok) throw new ZiaConfigurationError('Zoho no autorizó el acceso a Zia.');
      let data;
      try { data = await response.json(); } catch { throw new ZiaConfigurationError('Zoho devolvió una respuesta no válida.'); }
      if (typeof data?.access_token !== 'string' || !data.access_token.trim() || !Number.isFinite(data.expires_in) || data.expires_in <= 60) throw new ZiaConfigurationError('Zoho no autorizó el acceso a Zia.');
      token = data.access_token;
      validUntil = Date.now() + (data.expires_in - 60) * 1000;
      return token;
    })();
    try { return await pending; } finally { pending = undefined; }
  };
}
