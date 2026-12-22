/** Validate a public origin before it is used for OAuth redirects or CSRF checks. */
export function parseZohoHostedOrigin(raw) {
  if (typeof raw !== 'string' || !raw || raw !== raw.trim()) throw new Error('Falta el origen público');
  let url;
  try { url = new URL(raw); } catch { throw new Error('Origen público no válido'); }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash || url.origin !== raw ||
      url.hostname === 'localhost' || url.hostname.endsWith('.localhost')) {
    throw new Error('El origen público debe ser un origen HTTPS sin rutas ni credenciales');
  }
  return { origin: url.origin, redirectUri: `${url.origin}/api/auth/zoho/callback`, secureCookies: true };
}

/** Fail closed: hosted access must be explicitly enabled with a fixed HTTPS origin. */
export function zohoRuntimeConfig(env) {
  if (env.ZOHO_HOSTED_ENABLE === '1') {
    const config = parseZohoHostedOrigin(env.ZOHO_HOSTED_ORIGIN);
    return { ...config, hosted: true };
  }
  if (env.NODE_ENV === 'development' && env.ZOHO_LOGIN_POC === '1') {
    return { origin: 'http://localhost:3000', redirectUri: 'http://localhost:3000/api/auth/zoho/callback', secureCookies: false, hosted: false };
  }
  return null;
}

/** Limit hosted deployments to the explicitly selected isolated Neon branch. */
export function isolatedNeonUrl(raw, hosted) {
  if (typeof raw !== 'string' || !raw) throw new Error('Base no configurada');
  let url;
  try { url = new URL(raw); } catch { throw new Error('Conexión de base no válida'); }
  const endpoint = 'ep-empty-morning-bgpemufi';
  const labels = url.hostname.split('.');
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || labels.length < 3 ||
      !url.hostname.endsWith('.aws.neon.tech') || !/^ep-[a-z0-9-]+$/.test(labels[0])) throw new Error('Origen de base no válido');
  if (hosted && labels[0] !== endpoint && labels[0] !== `${endpoint}-pooler`) throw new Error('La base no corresponde a la rama aislada');
  if (!hosted) { labels[0] = endpoint; url.hostname = labels.join('.'); }
  return url.toString();
}
