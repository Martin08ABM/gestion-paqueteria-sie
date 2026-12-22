import { catalystRequestContext } from "./zoho-ocr.mjs";

// Resolves an OAuth token against Catalyst. This does not create an app session
// or grant local permissions; the documented token scope must be verified.
export async function getCatalystCurrentUser(options) {
  const { url, headers } = catalystRequestContext(options);
  let response;
  try {
    response = await (options.fetchImpl ?? fetch)(new URL(`/baas/v1/project/${options.projectId}/project-user/current`, url), {
      method: "GET", headers, redirect: "error", signal: AbortSignal.timeout(10000),
    });
  } catch { return null; }
  if (!response.ok) return null;
  let result;
  try { result = await response.json(); } catch { return null; }
  const user = result?.data;
  // Large numeric identifiers cannot be represented safely in JavaScript.
  const id = typeof user?.user_id === "string" ? user.user_id : Number.isSafeInteger(user?.user_id) ? String(user.user_id) : "";
  if (result?.status !== "success" || user?.status !== "ACTIVE" || !/^\d+$/.test(id)) return null;
  return { id };
}
