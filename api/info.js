'use strict';
const auth = require('../lib/auth');

/* Visitor's own IP / location for the profile Information section.
   Runs server-side on purpose: the homepage CSP is connect-src 'self',
   so the browser cannot call ipwho.is / ipapi.co directly (that is why
   v6.4/v6.5 always showed "Unavailable"). Same-origin fetch works. */

function firstIp(req) {
  const xff = req.headers['x-forwarded-for'];
  const raw = (Array.isArray(xff) ? xff[0] : xff) || req.headers['x-real-ip'] ||
    (req.socket && req.socket.remoteAddress) || '';
  return String(raw).split(',')[0].trim().replace(/^::ffff:/, '');
}

function decode(v) {
  if (!v) return '';
  try { return decodeURIComponent(String(v)); } catch (e) { return String(v); }
}

function isPublicIp(ip) {
  if (!/^[0-9a-fA-F:.]{3,45}$/.test(ip)) return false;
  if (ip === '::1' || ip.startsWith('127.') || ip.startsWith('10.') ||
      ip.startsWith('192.168.') || ip.startsWith('169.254.')) return false;
  const m = ip.match(/^172\.(\d+)\./);
  if (m && +m[1] >= 16 && +m[1] <= 31) return false;
  return true;
}

module.exports = async (req, res) => {
  auth.securityHeaders(res);
  res.setHeader('Cache-Control', 'no-store, private');
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const ip = firstIp(req);
  let city = decode(req.headers['x-vercel-ip-city']);
  let region = decode(req.headers['x-vercel-ip-country-region']);
  let country = decode(req.headers['x-vercel-ip-country']);
  let isp = '';

  /* Vercel geo headers have no ISP, and may be absent off-Vercel.
     Fill the gaps server-side (not subject to the browser CSP). */
  if (isPublicIp(ip) && (!city || !isp)) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const r = await fetch('https://ipwho.is/' + encodeURIComponent(ip), { signal: ctrl.signal });
      clearTimeout(timer);
      const d = await r.json();
      if (d && d.success !== false) {
        city = city || d.city || '';
        region = region || d.region || '';
        country = country || d.country || '';
        isp = (d.connection && d.connection.isp) || '';
      }
    } catch (e) { /* fall through with whatever headers gave us */ }
  }

  const location = [city, region, country].filter(Boolean).join(', ');
  res.status(200).json({
    ok: true,
    ip: /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : '',
    location: location || '',
    network: isp || '',
  });
};
