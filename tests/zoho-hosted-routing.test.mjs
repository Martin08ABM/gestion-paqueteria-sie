import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as hostedConfig from '../app/lib/zoho-hosted-config.mjs';

async function load(env) {
  const source = await readFile(new URL('../app/lib/zoho-login-poc.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, process: { env }, URL, require: name => name === './zoho-hosted-config.mjs' ? hostedConfig : {} });
  return exports;
}

test('el entorno web usa solo el origen configurado y cookies seguras', async () => {
  const lib = await load({ NODE_ENV: 'production', ZOHO_HOSTED_ENABLE: '1', ZOHO_HOSTED_ORIGIN: 'https://app.example.com' });
  assert.equal(lib.pocEnabled(new Request('http://internal:3000/api/auth/zoho/start', { headers: { host: 'app.example.com' } })), true);
  assert.equal(lib.pocEnabled(new Request('http://internal:3000/api/auth/zoho/start', { headers: { host: 'internal:3000', 'x-forwarded-host': 'app.example.com' } })), true);
  assert.equal(lib.pocEnabled(new Request('http://internal:3000/api/auth/zoho/start', { headers: { host: 'other.example.com' } })), false);
  assert.equal(lib.pocEnabled(new Request('http://internal:3000/api/auth/zoho/start')), false);
  assert.equal(lib.transactionCookieOptions().secure, true);
  assert.equal(lib.runtimeConfig().redirectUri, 'https://app.example.com/api/auth/zoho/callback');
});

test('en producción falla cerrado si el origen no está configurado correctamente', async () => {
  for (const env of [{ NODE_ENV: 'production' }, { NODE_ENV: 'production', ZOHO_HOSTED_ENABLE: '1', ZOHO_HOSTED_ORIGIN: 'http://example.com' }]) {
    const lib = await load(env);
    assert.equal(lib.pocEnabled(new Request('https://app.example.com/api/auth/zoho/start')), false);
  }
});
