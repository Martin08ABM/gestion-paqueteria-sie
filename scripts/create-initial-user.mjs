// Uso local e interactivo: no expone un endpoint de registro de la aplicación.
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

if (!stdin.isTTY) {
  console.error('Ejecuta este asistente directamente en una terminal.');
  process.exit(1);
}
try { process.loadEnvFile('.env.local'); } catch { console.error('No se pudo cargar la configuración local.'); process.exit(1); }
if (!process.env.NEON_AUTH_BASE_URL) { console.error('Falta NEON_AUTH_BASE_URL en la configuración del servidor.'); process.exit(1); }
const readline = createInterface({ input: stdin, output: stdout });
const email = (await readline.question('Correo de la cuenta: ')).trim();
const name = (await readline.question('Nombre: ')).trim();
readline.close();
function passwordPrompt(prompt) {
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    let value = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const onData = input => {
      for (const char of input) {
        if (char === '\u0003') { cleanup(); reject(new Error('Cancelado')); return; }
        if (char === '\r' || char === '\n') { cleanup(); resolve(value); return; }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    function cleanup() { stdin.off('data', onData); stdin.setRawMode(false); stdin.pause(); stdout.write('\n'); }
    stdin.on('data', onData);
  });
}
try {
  const password = await passwordPrompt('Contraseña (no se mostrará): ');
  const confirmation = await passwordPrompt('Repite la contraseña: ');
  if (!email || !name || password.length < 8 || password !== confirmation) throw new Error('Comprueba los datos y que las contraseñas coincidan (mínimo 8 caracteres).');
  const url = new URL(process.env.NEON_AUTH_BASE_URL.replace(/\/$/, '') + '/sign-up/email');
  if (url.protocol !== 'https:') throw new Error('La URL de Neon Auth debe usar HTTPS.');
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' }, body: JSON.stringify({ email, name, password }) });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const messages = {
      MISSING_ORIGIN: 'Neon requiere un origen permitido.',
      INVALID_ORIGIN: 'El origen local no está permitido en Neon Auth.',
      VALIDATION_ERROR: 'Neon ha rechazado los datos por no cumplir sus requisitos.',
      USER_ALREADY_EXISTS: 'Ya existe una cuenta con ese correo.',
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya existe una cuenta con ese correo.',
      PASSWORD_TOO_SHORT: 'La contraseña no alcanza la longitud mínima de Neon.',
      PASSWORD_TOO_LONG: 'La contraseña supera la longitud máxima de Neon.',
      SIGN_UP_DISABLED: 'El registro por correo está deshabilitado en Neon Auth.',
    };
    const code = typeof body?.code === 'string' && Object.hasOwn(messages, body.code) ? body.code : null;
    const detail = code ? messages[code] : 'Neon ha rechazado la solicitud; consulta la configuración de Neon Auth.';
    console.error(`Neon no ha creado la cuenta (HTTP ${response.status}${code ? `, ${code}` : ''}). ${detail}`);
    process.exitCode = 1;
    process.exit();
  }
  console.log('Cuenta solicitada. Si Neon requiere verificar el correo, completa la verificación.');
} catch (error) {
  const safeMessages = new Set(['Cancelado', 'Comprueba los datos y que las contraseñas coincidan (mínimo 8 caracteres).', 'La URL de Neon Auth debe usar HTTPS.']);
  console.error(error instanceof Error && safeMessages.has(error.message) ? error.message : 'No se pudo conectar con Neon Auth. Comprueba la configuración y la conexión.');
  process.exitCode = 1;
}
