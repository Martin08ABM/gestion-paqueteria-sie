import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

for (const [path, kind] of [['../app/api/analyze-label/route.ts', 'label'], ['../app/api/analyze-delivery-sheet/route.ts', 'delivery']]) {
  test(`${kind} uses Zia after authorization and never falls back to OpenRouter`, async () => {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    let allowed = true;
    let quotaBlocked = false;
    let ziaFails = false;
    let calls = 0;
    const exports = {};
    const context = {
      exports, Response, URL, process: { env: { ANALYSIS_PROVIDER: 'zia' } },
      fetch: () => { throw new Error('OpenRouter must not be called'); },
      require(specifier) {
        if (specifier.endsWith('/lib/auth')) return { authorizedUser: async () => allowed ? { id: 'user' } : null };
        if (specifier.endsWith('/lib/analysis-rate-limit')) return { analysisQuotaError: async () => quotaBlocked ? Response.json({ error: 'quota' }, { status: 429 }) : null };
        if (specifier.endsWith('/upload.mjs')) return { readLabelImage: async () => ({ type: 'image/jpeg' }), UploadTooLargeError: class extends Error {} };
        if (specifier.endsWith('/lib/zia-analysis.mjs')) return {
          analyzeZiaImage: async (_image, receivedKind) => { calls++; assert.equal(receivedKind, kind); if (ziaFails) throw new Error('failed'); return kind === 'label' ? { sender: 'Example' } : { packages: [{ sender: 'Example' }] }; },
          ziaErrorResponse: () => ({ status: 503, message: 'Zia no disponible' }),
        };
        throw new Error(`unexpected dependency ${specifier}`);
      },
    };
    vm.runInNewContext(code, context);
    const request = () => new Request('https://app.example/api/test', { method: 'POST', headers: { origin: 'https://app.example' } });
    allowed = false;
    assert.equal((await exports.POST(request())).status, 401);
    assert.equal(calls, 0);
    allowed = true;
    quotaBlocked = true;
    assert.equal((await exports.POST(request())).status, 429);
    assert.equal(calls, 0);
    quotaBlocked = false;
    const ok = await exports.POST(request());
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('cache-control'), 'private, no-store');
    assert.equal(calls, 1);
    context.process.env.ANALYSIS_PROVIDER = 'zai';
    assert.equal((await exports.POST(request())).status, 503);
    assert.equal(calls, 1);
    context.process.env.ANALYSIS_PROVIDER = 'zia';
    ziaFails = true;
    assert.equal((await exports.POST(request())).status, 503);
    assert.equal(calls, 2);
  });
}
