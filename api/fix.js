'use strict';
const auth = require('../lib/auth');
const { fixGrammar } = require('../lib/grammar');
const visitors = require('../lib/visitors');

module.exports = async (req, res) => {
  auth.securityHeaders(res);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed.' });

  // Same-origin check (defense in depth alongside CSRF).
  const host = String(req.headers.host || '');
  const origin = String(req.headers.origin || '');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost.toLowerCase() !== host.toLowerCase()) {
        return res.status(403).json({ ok: false, error: 'Cross-origin requests are not allowed.' });
      }
    } catch { /* malformed origin: CSRF below still applies */ }
  }

  const cookies = auth.parseCookies(req);
  if (!auth.csrfOk(req, cookies)) {
    return res.status(403).json({ ok: false, error: 'Session expired. Please refresh the page and try again.' });
  }

  const s = await auth.settings();
  if (s.maintenance) {
    return res.status(503).json({ ok: false, error: 'The fixer is temporarily under maintenance. Please try again shortly.' });
  }
  if (!(await auth.rateAllowed(req, 'fix', s.ratePerMinute))) {
    return res.status(429).json({ ok: false, error: 'Too many requests. Please wait a minute and try again.' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const text = body && typeof body.text === 'string' ? body.text.replace(/\0/g, '') : '';
  const trimmed = text.trim();
  if (!trimmed) return res.status(422).json({ ok: false, error: 'Please enter some text first.' });
  if (text.length > s.maxChars) {
    return res.status(422).json({ ok: false, error: `Text is too long. Maximum is ${s.maxChars.toLocaleString()} characters.` });
  }

  try {
    const result = await fixGrammar(trimmed, s);
    await auth.statsBump(true, result.engine, result.provider);
    await auth.logEvent('fix_ok', { len: trimmed.length, corrections: result.corrections.length, engine: result.engine });
    try { await visitors.recordFix(req, trimmed, result.corrected); } catch {}
    return res.status(200).json({
      ok: true,
      corrected: result.corrected,
      changed: result.changed,
      corrections: result.corrections,
      engine: result.engine,
      lang: result.lang,
      langName: result.langName,
      layers: result.layers,
    });
  } catch (err) {
    await auth.statsBump(false, 'error');
    await auth.logEvent('fix_error', { msg: err.message });
    return res.status(502).json({ ok: false, error: 'The AI service is busy right now. Please try again in a few seconds.' });
  }
};
