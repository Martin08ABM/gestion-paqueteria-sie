import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeZiaImage, extractExplicitFields, ziaErrorResponse } from '../app/lib/zia-analysis.mjs';
import { ZohoOcrError } from '../app/lib/zoho-ocr.mjs';
import { extractZohoText } from '../app/lib/zoho-ocr.mjs';
import { scanZohoBarcode } from '../app/lib/zoho-barcode.mjs';
import { analyzeZohoText } from '../app/lib/zoho-text-analytics.mjs';
import { createZiaTokenProvider } from '../app/lib/zoho-zia-token.mjs';

const image = new Blob(['image'], { type: 'image/jpeg' });
const config = {
  apiOrigin: 'https://api.catalyst.zoho.com', projectId: '123', organizationId: '456', environment: 'Development',
  getAccessToken: async () => 'token',
  ocr: async () => ({ text: 'SEUR\nRemitente: Empresa Uno\nDestinatario: Ana\nSeguimiento: AB123456\nReferencia: PED-10', confidence: 90 }),
};

test('builds a conservative draft from labelled OCR fields', async () => {
  const result = await analyzeZiaImage(image, 'label', config);
  assert.equal(result.carrier, 'SEUR');
  assert.equal(result.sender, 'Empresa Uno');
  assert.equal(result.recipient, 'Ana');
  assert.equal(result.tracking, 'AB123456');
  assert.equal(result.type, '');
  assert.equal(result.category, '');
  assert.match(result.notice, /Revisa/);
});

test('does not infer tracking from an unrelated barcode and warns about mismatches', async () => {
  const result = await analyzeZiaImage(image, 'label', { ...config, barcode: true, scanBarcode: async () => ({ content: 'OTHER9988' }) });
  assert.equal(result.tracking, 'AB123456');
  assert.match(result.notice, /no coincide/);
});

test('delivery sheets need one explicitly labelled package and one tracking code', async () => {
  await assert.rejects(analyzeZiaImage(image, 'delivery', config), error => error instanceof ZohoOcrError && error.code === 'ambiguous_delivery');
  const single = await analyzeZiaImage(image, 'delivery', { ...config, ocr: async () => ({ text: 'Bultos: 1\nSeguimiento: 12345678', confidence: 90 }) });
  assert.equal(single.packages.length, 1);
  await assert.rejects(analyzeZiaImage(image, 'delivery', { ...config, ocr: async () => ({ text: 'Bultos: 2\nSeguimiento: 12345678', confidence: 90 }) }));
});

test('leaves conflicting or unlabelled values empty', () => {
  const result = extractExplicitFields('SEUR DHL\nRemitente:\nDestinatario: Ana\nSeguimiento: 123456\nSeguimiento: 987654');
  assert.equal(result.fields.carrier, '');
  assert.equal(result.fields.sender, '');
  assert.equal(result.fields.tracking, '');
  assert.equal(result.fields.recipient, 'Ana');
});

test('extracts labelled carrier and suggests package ID without assuming it is tracking', async () => {
  const text = 'Transportista: Envíos Delta\nIDde paquete: ED-334771\nRemitente: Suministros Aurora\nDestinatario: Diego Salazar\nDetalle del envío: Material de papelería';
  const result = await analyzeZiaImage(image, 'label', { ...config, ocr: async () => ({ text, confidence: 98 }) });
  assert.equal(result.carrier, 'Envíos Delta');
  assert.equal(result.sender, 'Suministros Aurora');
  assert.equal(result.recipient, 'Diego Salazar');
  assert.equal(result.tracking, '');
  assert.match(result.notice, /ID de paquete: ED-334771/);
});

test('does not silently accept a sender contaminated by arrival text', async () => {
  const text = 'Transportista: FlashBox\nDde paquete: FB-219874\nRemitente: Tecnología Nova Llego\nDestinatario: Martín Aguilar';
  const result = await analyzeZiaImage(image, 'label', { ...config, ocr: async () => ({ text, confidence: 94 }) });
  assert.equal(result.carrier, 'FlashBox');
  assert.equal(result.sender, '');
  assert.equal(result.recipient, 'Martín Aguilar');
  assert.equal(result.tracking, '');
  assert.match(result.notice, /remitente puede incluir texto/);
  assert.match(result.notice, /ID de paquete: FB-219874/);
});

test('does not suggest conflicting package IDs or guess between labelled carriers', () => {
  const result = extractExplicitFields('Transportista: A\nTransportista: B\nID de paquete: AA1234\nID de paquete: BB5678');
  assert.equal(result.fields.carrier, '');
  assert.equal(result.packageIdHint, '');
});

test('optional Text Analytics exposes names as review hints, not sender guesses', async () => {
  const result = await analyzeZiaImage(image, 'label', { ...config, textAnalytics: true, analyzeText: async () => [{ ner: { general_entities: [{ ner_tag: 'Person', token: 'Nombre Detectado' }] } }] });
  assert.equal(result.sender, 'Empresa Uno');
  assert.match(result.notice, /Nombre Detectado/);
});

test('maps unsupported images without making requests', async () => {
  await assert.rejects(analyzeZiaImage(new Blob(['gif'], { type: 'image/gif' }), 'label', { getAccessToken: () => { throw new Error('must not run'); } }), error => ziaErrorResponse(error).status === 415);
});

test('runs the complete Zia request sequence with a simulated provider', async () => {
  const paths = [];
  const fakeFetch = async (url, options) => {
    paths.push(url.pathname);
    if (url.pathname === '/oauth/v2/token') return Response.json({ access_token: 'access', expires_in: 3600 });
    assert.equal(options.headers.Authorization, 'Zoho-oauthtoken access');
    if (url.pathname.endsWith('/ml/ocr')) return Response.json({ status: 'success', data: { text: 'SEUR\nBultos: 1\nSeguimiento: 12345678', confidence: 90 } });
    if (url.pathname.endsWith('/ml/barcode')) return Response.json({ status: 'success', data: { content: '12345678' } });
    if (url.pathname.endsWith('/ml/text-analytics')) return Response.json({ status: 'success', data: [{ ner: { general_entities: [] } }] });
    throw new Error('unexpected request');
  };
  const token = createZiaTokenProvider({ accountsOrigin: 'https://accounts.zoho.com', clientId: 'id', clientSecret: 'secret', refreshToken: 'refresh' }, fakeFetch);
  const result = await analyzeZiaImage(image, 'delivery', {
    ...config, getAccessToken: token, barcode: true, textAnalytics: true,
    ocr: options => extractZohoText({ ...options, fetchImpl: fakeFetch }),
    scanBarcode: options => scanZohoBarcode({ ...options, fetchImpl: fakeFetch }),
    analyzeText: options => analyzeZohoText({ ...options, fetchImpl: fakeFetch }),
  });
  assert.equal(result.packages[0].tracking, '12345678');
  assert.deepEqual(paths, ['/oauth/v2/token', '/baas/v1/project/123/ml/ocr', '/baas/v1/project/123/ml/barcode', '/baas/v1/project/123/ml/text-analytics']);
});
