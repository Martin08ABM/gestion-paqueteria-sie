import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createZohoTestSession, verifyZohoTestSession } from '../app/lib/zoho-test-session.mjs';

test('solo acepta sesiones firmadas con la clave correcta', async () => {
  const secret = randomBytes(32).toString('base64url');
  const sessionId = randomUUID();
  const token = await createZohoTestSession('zoho-subject', secret, sessionId);
  assert.deepEqual(await verifyZohoTestSession(token, secret), { subject: 'zoho-subject', sessionId });
  assert.equal(await verifyZohoTestSession(token, randomBytes(32).toString('base64url')), null);
  assert.equal(await verifyZohoTestSession(token + 'x', secret), null);
});

test('no crea sesiones con identidades o claves inválidas', async () => {
  await assert.rejects(createZohoTestSession('', randomBytes(32).toString('base64url'), randomUUID()));
  await assert.rejects(createZohoTestSession('id', 'corta', randomUUID()));
  await assert.rejects(createZohoTestSession('id', randomBytes(32).toString('base64url'), 'no-es-un-uuid'));
});
