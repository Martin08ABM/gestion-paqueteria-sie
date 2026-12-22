'use strict';

const { zcAuth, UserManagement } = require('@zcatalyst/auth');

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

// Requires Catalyst Security Rules authentication=required before deployment.
// This only identifies the caller; application roles must be checked separately.
module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const app = await zcAuth.init(req, { scope: 'user' });
    const user = await new UserManagement(app).getCurrentUser();
    const id = typeof user?.user_id === 'string' ? user.user_id : Number.isSafeInteger(user?.user_id) ? String(user.user_id) : '';
    if (!/^\d+$/.test(id) || !['ACTIVE', 'enabled'].includes(user?.status)) {
      return send(res, 401, { error: 'unauthenticated' });
    }
    return send(res, 200, { id });
  } catch {
    return send(res, 401, { error: 'unauthenticated' });
  }
};
