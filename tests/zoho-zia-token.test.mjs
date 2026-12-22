import assert from 'node:assert/strict';
import test from 'node:test';
import { createZiaTokenProvider, ZiaConfigurationError } from '../app/lib/zoho-zia-token.mjs';

const config = { accountsOrigin: 'https://accounts.zoho.com', clientId: 'id', clientSecret: 'secret', refreshToken: 'refresh' };

test('refreshes in the request body and coalesces concurrent calls', async () => {
  let calls = 0;
  const provider = createZiaTokenProvider(config, async (url, options) => {
    calls++;
    assert.equal(url.href, 'https://accounts.zoho.com/oauth/v2/token');
    assert.equal(options.body.get('grant_type'), 'refresh_token');
    assert.equal(options.body.get('client_secret'), 'secret');
    assert.equal(options.redirect, 'error');
    return Response.json({ access_token: 'access', expires_in: 3600 });
  });
  assert.deepEqual(await Promise.all([provider(), provider()]), ['access', 'access']);
  assert.equal(await provider(), 'access');
  assert.equal(calls, 1);
});

test('rejects unsafe origins and does not expose errors containing credentials', async () => {
  assert.throws(() => createZiaTokenProvider({ ...config, accountsOrigin: 'https://accounts.zoho.com.evil.example' }), ZiaConfigurationError);
  const provider = createZiaTokenProvider(config, async () => Response.json({ error: 'secret' }));
  await assert.rejects(provider(), error => error instanceof ZiaConfigurationError && !error.message.includes('secret'));
});
