import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveZohoOidcIdentity } from '../app/lib/zoho-oidc-identity.mjs';

const identity = { issuer: 'https://accounts.zoho.com', clientId: 'client', subject: 'verified.subject' };

test('resuelve una asociación explícita y conserva el ID original', async () => {
  const sql = async (strings, ...values) => {
    assert.match(strings.join('?'), /u\.active = true/);
    assert.deepEqual(values, [identity.issuer, identity.clientId, identity.subject]);
    return [{ id: 'user_existing', role: 'admin' }];
  };
  assert.deepEqual(await resolveZohoOidcIdentity(sql, identity), { id: 'user_existing', role: 'admin' });
});

test('rechaza identidades no asociadas y roles desconocidos', async () => {
  assert.equal(await resolveZohoOidcIdentity(async () => [], identity), null);
  assert.equal(await resolveZohoOidcIdentity(async () => [{ id: 'user_existing', role: 'guest' }], identity), null);
});

test('rechaza datos de identidad no válidos antes de consultar', async () => {
  const sql = () => { throw new Error('No debe consultar'); };
  for (const invalid of [{ ...identity, issuer: 'https://example.com' }, { ...identity, subject: '' }, { ...identity, clientId: '' }]) {
    assert.equal(await resolveZohoOidcIdentity(sql, invalid), null);
  }
});
