'use strict';
const crypto = require('crypto');
const auth = require('../lib/auth');
const store = require('../lib/store');

/* Anonymous history sync. The client owns a random sync ID (shown as a
   code the user can enter in another browser). Only its hash is used as
   the storage key. Items expire after 180 days. */
function cleanId(v) {
  const id = String(v || '').replace(/[^a-zA-Z0-9]/g, '');
  return id.length >= 24 && id.length <= 64 ? id : '';
}
function keyFor(id) {
  return 'gf:history:' + crypto.createHash('sha256').update(id).digest('hex').slice(0, 32);
}
function cleanItem(h) {
  if (!h || typeof h.input !== 'string' || typeof h.corrected !== 'string') return null;
  const input = h.input.slice(0, 5000), corrected = h.corrected.slice(0, 8000);
  if (!input.trim() || !corrected.trim()) return null;
  return { input, corrected, at: Number(h.at) || Date.now() };
}
module.exports = async (req, res) => {
  auth.securityHeaders(res);
  res.setHeader('Cache-Control', 'no-store, private');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  const cookies = auth.parseCookies(req);
  if (!auth.csrfOk(req, cookies)) return res.status(403).json({ ok: false, error: 'Session expired. Refresh and try again.' });
  if (!(await auth.rateAllowed(req, 'history', 120))) return res.status(429).json({ ok: false, error: 'Too many requests.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const id = cleanId(body && body.id);
  if (!id) return res.status(422).json({ ok: false, error: 'Invalid sync code.' });
  const key = keyFor(id);
  const action = String((body && body.action) || 'pull');
  let items = (await store.get(key)) || [];
  if (action === 'push' || action === 'merge') {
    const incoming = (Array.isArray(body.items) ? body.items : [body.item]).map(cleanItem).filter(Boolean);
    const seen = new Set();
    items = incoming.concat(items).filter((h) => {
      const k = h.input + '\n' + h.corrected;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).sort((a, b) => b.at - a.at).slice(0, 30);
    await store.set(key, items, 180 * 24 * 3600);
  } else if (action === 'clear') {
    items = [];
    await store.del(key);
  } else if (action !== 'pull') {
    return res.status(400).json({ ok: false, error: 'Unknown action.' });
  }
  return res.status(200).json({ ok: true, items, persistent: store.upstashConfigured() });
};
