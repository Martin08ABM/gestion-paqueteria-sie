import { SignJWT, jwtVerify } from 'jose';

const issuer = 'sie-local-zoho-test';
const audience = 'sie-local';

function sessionKey(secret) {
  if (typeof secret !== 'string' || !/^[A-Za-z0-9_-]{43,}$/.test(secret)) throw new Error('Clave de sesión no válida');
  return new TextEncoder().encode(secret);
}

export async function createZohoTestSession(subject, secret, sessionId) {
  if (typeof subject !== 'string' || !subject || subject.length > 255) throw new Error('Identidad no válida');
  if (typeof sessionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) throw new Error('Sesión no válida');
  return new SignJWT({}).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuer(issuer)
    .setAudience(audience).setSubject(subject).setJti(sessionId).setIssuedAt().setExpirationTime('30m').sign(sessionKey(secret));
}

export async function verifyZohoTestSession(token, secret) {
  try {
    const { payload } = await jwtVerify(token, sessionKey(secret), { issuer, audience, algorithms: ['HS256'], maxTokenAge: '30m' });
    return typeof payload.sub === 'string' && payload.sub && payload.sub.length <= 255 &&
      typeof payload.jti === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.jti)
      ? { subject: payload.sub, sessionId: payload.jti } : null;
  } catch { return null; }
}
