import assert from 'node:assert/strict';
import test from 'node:test';
import { scanZohoBarcode } from '../app/lib/zoho-barcode.mjs';

const base = { apiOrigin: 'https://api.catalyst.zoho.com', projectId: '123', organizationId: '456', environment: 'Development', accessToken: 'test-token', image: new Blob(['image'], { type: 'image/png' }) };

test('sends an image as file and returns the decoded value without treating it as a tracking number', async () => {
  const result = await scanZohoBarcode({ ...base, fetchImpl: async (url, options) => {
    assert.equal(url.pathname, '/baas/v1/project/123/ml/barcode');
    assert.equal(options.body.get('file').type, 'image/png');
    assert.equal(options.headers.Environment, 'Development');
    assert.equal(options.redirect, 'error');
    return Response.json({ status: 'success', data: { content: 'https://example.test/receipt' } });
  } });
  assert.deepEqual(result, { content: 'https://example.test/receipt' });
});

test('rejects unsupported images and malformed results', async () => {
  await assert.rejects(scanZohoBarcode({ ...base, image: new Blob(['x'], { type: 'image/gif' }), fetchImpl: () => { throw new Error('must not send'); } }));
  await assert.rejects(scanZohoBarcode({ ...base, fetchImpl: async () => Response.json({ status: 'success', data: {} }) }));
});
