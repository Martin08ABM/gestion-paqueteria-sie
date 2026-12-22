import { catalystRequestContext, ZohoOcrError } from "./zoho-ocr.mjs";

// Text Analytics works on text, not images; it does not produce package fields.
export async function analyzeZohoText(options) {
  const { url, headers } = catalystRequestContext(options);
  if (typeof options.text !== "string" || !options.text.trim() || Array.from(options.text).length > 1500) {
    throw new ZohoOcrError("invalid_text");
  }
  let response;
  try {
    response = await (options.fetchImpl ?? fetch)(new URL(`/baas/v1/project/${options.projectId}/ml/text-analytics`, url), {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ document: [options.text] }), redirect: "error", signal: AbortSignal.timeout(60000),
    });
  } catch { throw new ZohoOcrError("connection_failed"); }
  if (!response.ok) throw new ZohoOcrError(response.status === 429 ? "rate_limited" : "request_failed");
  let result;
  try { result = await response.json(); } catch { throw new ZohoOcrError("invalid_response"); }
  if (result?.status !== "success" || !Array.isArray(result.data)) throw new ZohoOcrError("invalid_response");
  return result.data;
}
