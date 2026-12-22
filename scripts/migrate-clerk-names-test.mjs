import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

// Solo se permite la rama de ensayo. No se imprimen datos personales ni claves.
const testEndpoint = 'ep-empty-morning-bgpemufi';
process.loadEnvFile('.env.local');
const secret = process.env.CLERK_SECRET_KEY;
if (!secret || !/^sk_(test|live)_[A-Za-z0-9]+$/.test(secret)) throw new Error('Clave de Clerk no configurada');
const url = new URL(execFileSync('neon', ['connection-string', 'prueba-zoho-identidad'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim());
if (url.hostname.split('.')[0] !== testEndpoint || !url.hostname.endsWith('.aws.neon.tech')) throw new Error('Destino distinto de la rama de prueba');
const sql = neon(url.toString());
const rows = await sql`SELECT user_id FROM app_users UNION SELECT registered_by AS user_id FROM packages WHERE registered_by IS NOT NULL UNION SELECT deleted_by AS user_id FROM packages WHERE deleted_by IS NOT NULL`;
const relevant = new Set(rows.map(row => row.user_id).filter(id => typeof id === 'string' && id.startsWith('user_')));
const found = [];
let offset = 0;
for (;;) {
  // La cabecera va por stdin, no figura en argumentos ni en logs del proceso.
  const config = `header = "Authorization: Bearer ${secret}"\nheader = "Clerk-API-Version: 2026-05-12"\n`;
  const response = execFileSync('curl', ['--silent', '--show-error', '--fail', '--config', '-', `https://api.clerk.com/v1/users?limit=100&offset=${offset}`], { input: config, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  const users = JSON.parse(response);
  if (!Array.isArray(users)) throw new Error('Respuesta inesperada de Clerk');
  for (const user of users) {
    if (!relevant.has(user.id)) continue;
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.username;
    if (typeof name === 'string' && name.trim() && name.length <= 300) found.push({ id: user.id, name: name.trim() });
  }
  if (users.length < 100) break;
  offset += users.length;
}
if (process.argv.includes('--apply')) {
  const [present] = await sql`SELECT to_regclass('public.app_user_profiles') IS NOT NULL AS present`;
  if (!present.present) {
    const migration = readFileSync('migrations/014_local_user_profiles.sql', 'utf8');
    const statement = migration.match(/CREATE TABLE app_user_profiles\s*\([\s\S]*?\n\);/)?.[0];
    if (!statement) throw new Error('Migración no reconocida');
    await sql.transaction([sql.query(statement)]);
  }
  if (found.length) await sql.transaction(found.map(user => sql`INSERT INTO app_user_profiles (user_id, display_name, source)
    VALUES (${user.id}, ${user.name}, 'clerk_migration') ON CONFLICT (user_id) DO NOTHING`));
}
console.log(JSON.stringify({ branch: 'prueba-zoho-identidad', relevantUsers: relevant.size, namesFound: found.length, namesMissing: relevant.size - found.length, applied: process.argv.includes('--apply') }));
