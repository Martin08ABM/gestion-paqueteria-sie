import assert from "node:assert/strict";
import test from "node:test";
import { extractZohoText, ZohoOcrError } from "../app/lib/zoho-ocr.mjs";

const base = { apiOrigin: "https://api.catalyst.zoho.com", projectId: "123", organizationId: "456", environment: "Development", accessToken: "test-token", image: new Blob(["image"], { type: "image/jpeg" }) };

test("OCR sends an image to Catalyst and returns recognized text", async () => {
  const result = await extractZohoText({ ...base, fetchImpl: async (url, options) => {
    assert.equal(url.href, "https://api.catalyst.zoho.com/baas/v1/project/123/ml/ocr");
    assert.equal(options.headers.Authorization, "Zoho-oauthtoken test-token");
    assert.equal(options.headers.Environment, "Development");
    assert.equal(options.redirect, "error");
    assert.equal(options.body.get("image").type, "image/jpeg");
    return Response.json({ status: "success", data: { text: "Entrega 123", confidence: 95 } });
  } });
  assert.deepEqual(result, { text: "Entrega 123", confidence: 95 });
});

test("OCR rejects unsafe configuration and unsupported GIF before sending", async () => {
  for (const changes of [{ apiOrigin: "https://api.catalyst.zoho.com.evil.example" }, { image: new Blob(["gif"], { type: "image/gif" }) }]) {
    await assert.rejects(extractZohoText({ ...base, ...changes, fetchImpl: () => { throw new Error("must not send"); } }), ZohoOcrError);
  }
});

test("OCR rejects API errors and malformed responses without exposing response content", async () => {
  for (const response of [new Response("secret", { status: 401 }), Response.json({ status: "success", data: {} })]) {
    await assert.rejects(extractZohoText({ ...base, fetchImpl: async () => response }), error => error instanceof ZohoOcrError && !error.message.includes("secret"));
  }
});
