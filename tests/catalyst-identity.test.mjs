import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCatalystIdentity } from '../app/lib/catalyst-identity.mjs';

test('resolves an explicitly linked user using the configured project and environment', async () => {
  const sql = async (strings, ...values) => {
    assert.deepEqual(values, ['123', 'Development', '456']);
    assert.match(strings.join('?'), /u\.active = true/);
    return [{ id: 'existing-clerk-id', role: 'admin' }];
  };
  assert.deepEqual(await resolveCatalystIdentity(sql, { projectId: '123', environment: 'Development', catalystUserId: '456' }), { id: 'existing-clerk-id', role: 'admin' });
});

test('rejects invalid identities, missing links and unrecognized roles', async () => {
  const invalid = await resolveCatalystIdentity(() => { throw new Error('must not query'); }, { projectId: '123', environment: 'Development', catalystUserId: 'x' });
  assert.equal(invalid, null);
  assert.equal(await resolveCatalystIdentity(async () => [], { projectId: '123', environment: 'Production', catalystUserId: '456' }), null);
  assert.equal(await resolveCatalystIdentity(async () => [{ id: 'id', role: 'unknown' }], { projectId: '123', environment: 'Development', catalystUserId: '456' }), null);
});
