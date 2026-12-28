'use strict';
const crypto = require('crypto');
const store = require('./store');

function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (fwd || req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || '')
    .replace(/^::ffff:/, '');
}
function decode(v) {
  if (!v) return '';
  try { return decodeURIComponent(String(v)); } catch (e) { return String(v); }
}
function parseUa(ua) {
  ua = String(ua || '');
  let device = 'Desktop', os = 'Unknown', browser = 'Unknown';
  if (/iPhone/.test(ua)) device = 'iPhone';
  else if (/iPad/.test(ua)) device = 'iPad';
  else if (/Android/.test(ua)) {
    const m = ua.match(/Android[^;]*;\s*([^;)]+)/);
    device = m ? m[1].trim().replace(/\s+Build\/.*$/, '') : 'Android';
  } else if (/Macintosh/.test(ua)) device = 'Mac';
  else if (/Windows/.test(ua)) device = 'Windows PC';
  else if (/Linux/.test(ua)) device = 'Linux';
  const ios = ua.match(/OS (\d+)[_.](\d+)/);
  const andr = ua.match(/Android (\d+(?:\.\d+)?)/);
  if (ios && /iPhone|iPad/.test(ua)) os = 'iOS ' + ios[1] + '.' + ios[2];
  else if (andr) os = 'Android ' + andr[1];
  else if (/Mac OS X (\d+)[_.](\d+)/.test(ua)) { const m = ua.match(/Mac OS X (\d+)[_.](\d+)/); os = 'macOS ' + m[1] + '.' + m[2]; }
  else if (/Windows NT 10/.test(ua)) os = 'Windows 10/11';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Linux/.test(ua)) os = 'Linux';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/OPR\//.test(ua)) browser = 'Opera';
  else if (/CriOS/.test(ua)) browser = 'Chrome iOS';
  else if (/Chrome\//.test(ua)) browser = 'Chrome';
  else if (/FxiOS/.test(ua)) browser = 'Firefox iOS';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Safari\//.test(ua)) browser = 'Safari';
  if (/FBAN|FBAV/.test(ua)) browser += ' · Facebook';
  else if (/Instagram/.test(ua)) browser += ' · Instagram';
  return { device, os, browser };
}
async function recordVisitor(req) {
  const ip = clientIp(req);
  const ua = String(req.headers['user-agent'] || '').slice(0, 400);
  if (!ip || !ua || /bot|crawler|spider|preview/i.test(ua)) return;
  const parsed0 = parseUa(ua);
  const key = sha256(ip + '|' + parsed0.device + '|' + parsed0.browser + '|' + parsed0.os).slice(0, 20);
  const now = Date.now();
  const list = (await store.get('gf:visitors')) || [];
  const loc = [decode(req.headers['x-vercel-ip-city']),
    decode(req.headers['x-vercel-ip-country-region']),
    decode(req.headers['x-vercel-ip-country'])].filter(Boolean).join(', ');
  const parsed = parseUa(ua);
  const existing = list.find((v) => v.id === key);
  if (existing) {
    existing.lastSeen = now;
    if (now - (existing.countedAt || 0) > 30 * 60 * 1000) { existing.visits += 1; existing.countedAt = now; }
    if (loc) existing.location = loc;
    existing.ip = ip;
  } else {
    list.unshift({
      id: key, ip, location: loc, ua,
      device: parsed.device, os: parsed.os, browser: parsed.browser,
      language: String(req.headers['accept-language'] || '').split(',')[0].slice(0, 20),
      firstSeen: now, lastSeen: now, countedAt: now, visits: 1,
    });
  }
  list.sort((a, b) => b.lastSeen - a.lastSeen);
  await store.set('gf:visitors', list.slice(0, 200));
}
async function recentVisitors() { return (await store.get('gf:visitors')) || []; }
function visitorId(req) {
  const ip = clientIp(req);
  const ua = String(req.headers['user-agent'] || '').slice(0, 400);
  const p = parseUa(ua);
  return sha256(ip + '|' + p.device + '|' + p.browser + '|' + p.os).slice(0, 20);
}
/* Per-user grammar history for the admin panel (owner view). */
async function recordFix(req, input, corrected) {
  const ip = clientIp(req);
  const ua = String(req.headers['user-agent'] || '').slice(0, 400);
  if (!ip || !ua || /bot|crawler|spider|preview/i.test(ua)) return;
  await recordVisitor(req);
  const parsed = parseUa(ua);
  const loc = [decode(req.headers['x-vercel-ip-city']),
    decode(req.headers['x-vercel-ip-country-region']),
    decode(req.headers['x-vercel-ip-country'])].filter(Boolean).join(', ');
  const list = (await store.get('gf:fixhistory')) || [];
  const dup = list.find((x) => x.id === visitorId(req) && x.input === String(input || '').slice(0, 2000) && Date.now() - x.at < 60000);
  if (dup) return;
  list.unshift({
    id: visitorId(req), ip, location: loc,
    device: parsed.device, os: parsed.os, browser: parsed.browser,
    input: String(input || '').slice(0, 2000),
    corrected: String(corrected || '').slice(0, 3000),
    at: Date.now(),
  });
  await store.set('gf:fixhistory', list.slice(0, 300));
}
async function recentFixes() { return (await store.get('gf:fixhistory')) || []; }

module.exports = { recordVisitor, recentVisitors, parseUa, clientIp, visitorId, recordFix, recentFixes };
