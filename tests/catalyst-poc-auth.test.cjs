const assert = require('node:assert/strict');
const test = require('node:test');
const Module = require('node:module');

const originalLoad = Module._load;
let currentUser;
let failInit = false;
const authenticatedApp = {};
Module._load = function (request, ...args) {
  if (request === '@zcatalyst/auth') return {
    zcAuth: { init: async () => { if (failInit) throw new Error('invalid session'); return authenticatedApp; } },
    UserManagement: class { constructor(app) { assert.equal(app, authenticatedApp); } async getCurrentUser() { return currentUser; } },
  };
  return originalLoad.call(this, request, ...args);
};
const handler = require('../catalyst-poc/functions/paquetes_zoho_poc/index.js');
Module._load = originalLoad;

async function invoke(method = 'GET') {
  const response = { writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = JSON.parse(body); } };
  await handler({ method }, response);
  return response;
}

test('returns only the identifier of an authenticated active user', async () => {
  currentUser = { user_id: '123456789012345678', status: 'ACTIVE', email_id: 'private@example.test' };
  const result = await invoke();
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { id: '123456789012345678' });
  assert.equal(result.headers['Cache-Control'], 'no-store');
});

test('rejects inactive users, unsafe identifiers, and invalid sessions', async () => {
  for (const user of [{ user_id: '123', status: 'disabled' }, { user_id: 123456789012345678, status: 'ACTIVE' }, null]) {
    currentUser = user;
    assert.equal((await invoke()).status, 401);
  }
  failInit = true;
  assert.equal((await invoke()).status, 401);
  assert.equal((await invoke('POST')).status, 405);
});
