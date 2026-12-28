'use strict';
const auth = require('../lib/auth');

module.exports = async (req, res) => {
  auth.securityHeaders(res);
  res.setHeader('Cache-Control', 'no-store');
  const token = auth.newCsrfToken();
  res.setHeader('Set-Cookie', auth.cookieHeader('gf_csrf', token, 3600, req));
  res.status(200).json({ ok: true, csrf: token });
};
