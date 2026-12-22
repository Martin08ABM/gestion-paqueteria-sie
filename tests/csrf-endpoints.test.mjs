import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const routes = [
  ["../app/api/admin/users/route.ts", "POST"],
  ["../app/api/admin/users/route.ts", "DELETE"],
  ["../app/api/packages/[id]/route.ts", "DELETE"],
  ["../app/api/packages/route.ts", "POST"],
  ["../app/api/packages/live-query/route.ts", "POST"],
  ["../app/api/analyze-label/route.ts", "POST"],
  ["../app/api/analyze-delivery-sheet/route.ts", "POST"],
];

async function loadHandler(path, method, env = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  let authCalls = 0;
  const exports = {};
  const context = {
    exports,
    Response,
    URL,
    process: { env },
    require(specifier) {
      if (specifier.endsWith("/lib/auth")) return { authorizedUser: async () => { authCalls++; return null; } };
      return {};
    },
  };
  vm.runInNewContext(code, context, { filename: path });
  return { handler: exports[method], authCalls: () => authCalls };
}

test('detrás de un proxy valida el Origin HTTPS configurado, no la URL interna', async () => {
  const { handler, authCalls } = await loadHandler('../app/api/admin/users/route.ts', 'POST', {
    ZOHO_HOSTED_ENABLE: '1', ZOHO_HOSTED_ORIGIN: 'https://app.example.com',
  });
  const foreign = await handler(new Request('http://internal:3000/api/test', { method: 'POST', headers: { origin: 'https://evil.example' } }));
  assert.equal(foreign.status, 403);
  assert.equal(authCalls(), 0);
  const allowed = await handler(new Request('http://internal:3000/api/test', { method: 'POST', headers: { origin: 'https://app.example.com' } }));
  assert.equal(allowed.status, 403);
  assert.equal(authCalls(), 1);
});

for (const [path, method] of routes) {
  test(`${method} ${path} exige Origin del mismo origen antes de autenticar`, async () => {
    const { handler, authCalls } = await loadHandler(path, method);
    for (const origin of [undefined, "null", "https://evil.example", "https://app.example.evil.example", "http://app.example", "https://app.example:444"]) {
      const headers = origin === undefined ? {} : { origin };
      const response = await handler(new Request("https://app.example/api/test", { method, headers }), { params: Promise.resolve({ id: "test" }) });
      assert.equal(response.status, 403, `Origin: ${origin}`);
      assert.equal((await response.json()).error, "Origen no permitido.");
      assert.equal(authCalls(), 0);
    }

    const response = await handler(new Request("https://app.example/api/test", {
      method,
      headers: { origin: "https://app.example" },
    }), { params: Promise.resolve({ id: "test" }) });
    assert.equal(authCalls(), 1);
    assert.ok(response.status === 401 || response.status === 403);
    assert.notEqual((await response.json()).error, "Origen no permitido.");
  });
}
