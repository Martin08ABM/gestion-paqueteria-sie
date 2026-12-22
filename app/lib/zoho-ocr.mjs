// Server-side building block. The caller must provide a short-lived OAuth token;
// obtaining and refreshing it is intentionally separate from OCR.
const API_HOST = /^api\.catalyst\.zoho\.(?:com|eu|in|com\.au|ca|jp|sa|ae)$/;
const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/bmp": "bmp", "image/tiff": "tiff", "application/pdf": "pdf" };

export class ZohoOcrError extends Error {
  constructor(code) {
    super(`Zoho OCR: ${code}`);
    this.name = "ZohoOcrError";
    this.code = code;
  }
}

export function catalystRequestContext({ apiOrigin, projectId, organizationId, environment, accessToken }) {
  let url;
  try { url = new URL(apiOrigin); } catch { throw new ZohoOcrError("invalid_configuration"); }
  if (url.protocol !== "https:" || !API_HOST.test(url.hostname) || url.port || url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
      !/^\d+$/.test(projectId) || !/^\d+$/.test(organizationId) || !["Development", "Production"].includes(environment) ||
      typeof accessToken !== "string" || !accessToken.trim() || /[\r\n]/.test(accessToken)) {
    throw new ZohoOcrError("invalid_configuration");
  }
  return { url, headers: { Authorization: `Zoho-oauthtoken ${accessToken}`, "Catalyst-org": organizationId, Environment: environment } };
}

/**
 * @param {{apiOrigin: string, projectId: string, organizationId: string, environment: string, accessToken: string, image: Blob, fetchImpl?: typeof fetch}} options
 */
export async function extractZohoText({ apiOrigin, projectId, organizationId, environment, accessToken, image, fetchImpl = fetch }) {
  const { url, headers } = catalystRequestContext({ apiOrigin, projectId, organizationId, environment, accessToken });
  if (!(image instanceof Blob) || !Object.hasOwn(IMAGE_TYPES, image.type) || image.size === 0 || image.size > 20 * 1024 * 1024) {
    throw new ZohoOcrError("invalid_image");
  }

  const form = new FormData();
  form.append("image", image, `image.${IMAGE_TYPES[image.type]}`);
  let response;
  try {
    response = await fetchImpl(new URL(`/baas/v1/project/${projectId}/ml/ocr`, url), {
      method: "POST",
      headers,
      body: form,
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new ZohoOcrError("connection_failed");
  }
  if (!response.ok) throw new ZohoOcrError(response.status === 429 ? "rate_limited" : "request_failed");
  let result;
  try { result = await response.json(); } catch { throw new ZohoOcrError("invalid_response"); }
  if (result?.status !== "success" || typeof result.data?.text !== "string" || typeof result.data?.confidence !== "number" || !Number.isFinite(result.data.confidence)) {
    throw new ZohoOcrError("invalid_response");
  }
  return { text: result.data.text, confidence: result.data.confidence };
}
