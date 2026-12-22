import assert from "node:assert/strict";
import test from "node:test";
import { analyzeZohoText } from "../app/lib/zoho-text-analytics.mjs";

const base = { apiOrigin: "https://api.catalyst.zoho.com", projectId: "123", organizationId: "456", environment: "Development", accessToken: "token", text: "Entrega 123" };

test("sends text to Text Analytics and returns its results", async () => {
  const result = await analyzeZohoText({ ...base, fetchImpl: async (url, options) => {
    assert.match(url.pathname, /\/ml\/text-analytics$/);
    assert.deepEqual(JSON.parse(options.body), { document: ["Entrega 123"] });
    return Response.json({ status: "success", data: [{ ner: { general_entities: [] } }] });
  } });
  assert.equal(result.length, 1);
});

test("rejects excessively long input and malformed output", async () => {
  await assert.rejects(analyzeZohoText({ ...base, text: "x".repeat(1501) }));
  await assert.rejects(analyzeZohoText({ ...base, fetchImpl: async () => Response.json({ status: "success", data: {} }) }));
});
