'use strict';
const auth = require('../lib/auth');
const visitors = require('../lib/visitors');

module.exports = async (req, res) => {
  auth.securityHeaders(res);
  res.setHeader('Cache-Control', 'no-store');
  const s = await auth.settings();
  auth.visitBump(req).catch(() => {});
  visitors.recordVisitor(req).catch(() => {});
  res.status(200).json({
    ok: true,
    siteTitle: s.siteTitle,
    developerName: s.developerName,
    facebookUrl: s.facebookUrl,
    maintenance: s.maintenance,
    maxChars: s.maxChars,
  });
};
