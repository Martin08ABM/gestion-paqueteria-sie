// El usuario ejecuta este asistente localmente; no se guardan códigos ni contraseñas.
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

if (!stdin.isTTY) { console.error('Ejecuta este asistente directamente en una terminal.'); process.exit(1); }
try { process.loadEnvFile('.env.local'); } catch { console.error('No se pudo cargar la configuración local.'); process.exit(1); }
let base;
try {
  base = new URL(process.env.NEON_AUTH_BASE_URL);
  if (base.protocol !== 'https:') throw new Error();
} catch { console.error('La URL de Neon Auth no es válida o no usa HTTPS.'); process.exit(1); }
const readline = createInterface({ input: stdin, output: stdout });
try {
  const email = (await readline.question('Correo de la cuenta que deseas verificar: ')).trim();
  if (!email || email.length > 254) throw new Error('Introduce un correo válido.');
  async function request(path, data) {
    const response = await fetch(base.href.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' }, body: JSON.stringify(data) });
    if (!response.ok) throw new Error(`Neon ha rechazado la solicitud (HTTP ${response.status}). Comprueba la configuración de verificación y el código.`);
  }
  await request('/email-otp/send-verification-otp', { email, type: 'email-verification' });
  console.log('Si Neon acepta el correo, recibirás un código de verificación.');
  readline.close();
  const otp = await new Promise((resolve, reject) => {
    stdout.write('Código recibido por correo (no se mostrará): ');
    let value = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const onData = input => { for (const char of input) {
      if (char === '\u0003') { cleanup(); reject(new Error('Cancelado')); return; }
      if (char === '\r' || char === '\n') { cleanup(); resolve(value); return; }
      if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
      else if (char >= ' ') value += char;
    } };
    function cleanup() { stdin.off('data', onData); stdin.setRawMode(false); stdin.pause(); stdout.write('\n'); }
    stdin.on('data', onData);
  });
  if (!/^\d{4,10}$/.test(otp)) throw new Error('El formato del código no es válido.');
  await request('/email-otp/verify-email', { email, otp });
  console.log('Neon ha aceptado la verificación.');
} catch (error) {
  const safe = error instanceof Error && (error.message.startsWith('Neon ha rechazado la solicitud (HTTP ') || error.message === 'Introduce un correo válido.' || error.message === 'El formato del código no es válido.');
  console.error(safe ? error.message : 'No se pudo conectar con Neon Auth.'); process.exitCode = 1;
} finally { readline.close(); }
