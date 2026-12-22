import assert from 'node:assert/strict';
import test from 'node:test';
import { loadClerkProfile } from '../app/lib/clerk-profile.mjs';

test('returns display data for a profile', async () => {
  const profile = await loadClerkProfile(async () => ({ fullName: '  Ana  ', primaryEmailAddress: { emailAddress: 'ana@example.test' } }));
  assert.deepEqual(profile, { available: true, name: 'Ana', email: 'ana@example.test' });
});

test('refuses missing, rejected and deleted accounts', async () => {
  assert.equal((await loadClerkProfile(async () => null)).available, false);
  for (const status of [400, 401, 403, 404]) {
    assert.equal((await loadClerkProfile(async () => { throw { status }; })).available, false);
  }
});

test('uses a display-only fallback for temporary errors', async () => {
  for (const status of [429, 500, undefined]) {
    assert.deepEqual(await loadClerkProfile(async () => { throw { status }; }), { available: true, name: 'Usuario', email: '' });
  }
});
