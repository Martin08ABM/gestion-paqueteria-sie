import { catalystRequestContext, ZohoOcrError } from './zoho-ocr.mjs';

const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Read a barcode; a decoded value is not necessarily a tracking number. */
export async function scanZohoBarcode(options) {
  const { url, headers } = catalystRequestContext(options);
  const image = options.image;
  if (!(image instanceof Blob) || !Object.hasOwn(IMAGE_TYPES, image.type) || image.size === 0 || image.size > 10 * 1024 * 1024) {
    throw new ZohoOcrError('invalid_image');
  }
  const body = new FormData();
  body.append('file', image, `image.${IMAGE_TYPES[image.type]}`);
  let response;
  try {
    response = await (options.fetchImpl ?? fetch)(new URL(`/baas/v1/project/${options.projectId}/ml/barcode`, url), {
      method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(60000),
    });
  } catch { throw new ZohoOcrError('connection_failed'); }
  if (!response.ok) throw new ZohoOcrError(response.status === 429 ? 'rate_limited' : 'request_failed');
  let result;
  try { result = await response.json(); } catch { throw new ZohoOcrError('invalid_response'); }
  if (result?.status !== 'success' || typeof result.data?.content !== 'string') throw new ZohoOcrError('invalid_response');
  return { content: result.data.content };
}
