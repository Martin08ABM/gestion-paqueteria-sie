import test from 'node:test';
import assert from 'node:assert/strict';
import { isolatedNeonUrl, parseZohoHostedOrigin, zohoRuntimeConfig } from '../app/lib/zoho-hosted-config.mjs';

test('prepara una redirección fija HTTPS para el entorno público', () => {
  assert.deepEqual(parseZohoHostedOrigin('https://paquetes.example.com'), {
    origin: 'https://paquetes.example.com',
    redirectUri: 'https://paquetes.example.com/api/auth/zoho/callback',
    secureCookies: true,
  });
});

test('requiere habilitar expresamente el alojamiento y solo permite HTTPS', () => {
  assert.equal(zohoRuntimeConfig({ NODE_ENV: 'production' }), null);
  assert.throws(() => zohoRuntimeConfig({ NODE_ENV: 'production', ZOHO_HOSTED_ENABLE: '1', ZOHO_HOSTED_ORIGIN: 'http://example.com' }));
  assert.deepEqual(zohoRuntimeConfig({ NODE_ENV: 'production', ZOHO_HOSTED_ENABLE: '1', ZOHO_HOSTED_ORIGIN: 'https://app.example.com' }), {
    origin: 'https://app.example.com', redirectUri: 'https://app.example.com/api/auth/zoho/callback', secureCookies: true, hosted: true,
  });
});

test('conserva el acceso local solo en development y cuando está habilitado', () => {
  assert.equal(zohoRuntimeConfig({ NODE_ENV: 'production', ZOHO_LOGIN_POC: '1' }), null);
  assert.equal(zohoRuntimeConfig({ NODE_ENV: 'development' }), null);
  assert.equal(zohoRuntimeConfig({ NODE_ENV: 'development', ZOHO_LOGIN_POC: '1' }).origin, 'http://localhost:3000');
});

test('el entorno web rechaza una base diferente a la rama aislada', () => {
  const prefix = 'postgresql://test:test@';
  const suffix = '.region.aws.neon.tech/test?sslmode=require';
  assert.throws(() => isolatedNeonUrl(`${prefix}ep-production${suffix}`, true));
  assert.throws(() => isolatedNeonUrl('https://ep-empty-morning-bgpemufi.region.aws.neon.tech/test', true));
  assert.ok(isolatedNeonUrl(`${prefix}ep-empty-morning-bgpemufi${suffix}`, true).includes('ep-empty-morning-bgpemufi.'));
  assert.ok(isolatedNeonUrl(`${prefix}ep-empty-morning-bgpemufi-pooler${suffix}`, true).includes('ep-empty-morning-bgpemufi-pooler.'));
  assert.ok(isolatedNeonUrl(`${prefix}ep-production${suffix}`, false).includes('ep-empty-morning-bgpemufi.'));
});

test('rechaza orígenes inseguros, credenciales y rutas adicionales', () => {
  for (const origin of ['', 'http://paquetes.example.com', 'https://localhost', 'https://user:pass@example.com', 'https://example.com/path', 'https://example.com?next=1', 'https://example.com/#test', ' https://example.com', 'https://example.com/']) {
    assert.throws(() => parseZohoHostedOrigin(origin));
  }
});
