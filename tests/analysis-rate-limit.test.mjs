import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

async function load(path, modules) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => modules[name] ?? {}, Response, URL, console, process: { env: {} } }, { filename: path });
  return exports;
}

test("la cuota parametriza la identidad y falla cerrada si la base de datos falla", async () => {
  let result = [{ user_id: "user_a" }];
  let calls = 0;
  const sql = async (strings, ...values) => {
    calls++;
    assert.deepEqual(values, ["user_a"]);
    assert.match(strings.join("?"), /ON CONFLICT \(user_id\) DO UPDATE/);
    assert.match(strings.join("?"), /RETURNING user_id/);
    if (result instanceof Error) throw result;
    return result;
  };
  const { analysisQuotaError } = await load("../app/lib/analysis-rate-limit.ts", { "./auth": { database: () => sql } });
  assert.equal(await analysisQuotaError("user_a"), null);
  result = [];
  assert.equal((await analysisQuotaError("user_a")).status, 429);
  result = new Error("database unavailable");
  assert.equal((await analysisQuotaError("user_a")).status, 503);
  assert.equal(calls, 3);
});

for (const path of ["../app/api/analyze-label/route.ts", "../app/api/analyze-delivery-sheet/route.ts"]) {
  test(`${path} comprueba la cuota antes de leer la imagen`, async () => {
    let quotaCalls = 0;
    let reads = 0;
    const modules = {
      "../../lib/auth": { authorizedUser: async () => ({ id: "user_a" }) },
      "../../lib/analysis-rate-limit": { analysisQuotaError: async id => { assert.equal(id, "user_a"); quotaCalls++; return Response.json({ error: "limit" }, { status: 429 }); } },
      "./upload.mjs": { readLabelImage: async () => { reads++; } },
      "../analyze-label/upload.mjs": { readLabelImage: async () => { reads++; } },
    };
    const { POST } = await load(path, modules);
    const response = await POST(new Request("https://example.test/api", { method: "POST", headers: { origin: "https://example.test" } }));
    assert.equal(response.status, 429);
    assert.equal(quotaCalls, 1);
    assert.equal(reads, 0);
  });
}
