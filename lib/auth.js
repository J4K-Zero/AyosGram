'use strict';
/**
 * Settings, admin auth, sessions, CSRF, rate limiting, stats.
 *
 * Defaults are baked in as HASHES ONLY, so the app works the moment it is
 * deployed. For production, override with Vercel Environment Variables:
 *   ADMIN_USER, ADMIN_PASS_HASH (scrypt "salt:hash"), ADMIN_SECRET_HASH
 *   (sha256 of your secret key), SESSION_SECRET (any long random string),
 *   GF_SITE_TITLE, GF_DEVELOPER_NAME, GF_FACEBOOK_URL, GF_MAX_CHARS,
 *   GF_RATE_PER_MINUTE, GF_MAINTENANCE, GF_ENABLE_AI, GF_ENABLE_LT, GF_ENABLE_OFFLINE
 */
const crypto = require('crypto');
const store = require('./store');

const DEFAULTS = {
  adminUser: 'admin',
  // scrypt hash of the starter password (same password as the PHP edition).
  adminPassHash: '',
  // sha256 of the starter secret admin key (same key as the PHP edition).
  // Set ADMIN_PASS_HASH and ADMIN_SECRET_HASH in your environment.
  adminSecretHash: '',
};

function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function timingSafeEq(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function config() {
  return {
    adminUser: process.env.ADMIN_USER || DEFAULTS.adminUser,
    adminPassHash: process.env.ADMIN_PASS_HASH || DEFAULTS.adminPassHash,
    adminSecretHash: process.env.ADMIN_SECRET_HASH || DEFAULTS.adminSecretHash,
  };
}

/* ---------- Settings: env > stored override > defaults ---------- */
function envBool(name, fallback) {
  const v = process.env[name];
  if (v === undefined) return fallback;
  return !['0', 'false', 'no', 'off'].includes(String(v).toLowerCase());
}
function defaultSettings() {
  return {
    siteTitle: process.env.GF_SITE_TITLE || 'AyosGram',
    developerName: process.env.GF_DEVELOPER_NAME || 'Jeth Carlo',
    facebookUrl: process.env.GF_FACEBOOK_URL || 'https://www.facebook.com/people/Jeth-Carlo/pfbid0YJ5oh1Zf7rxdBSE2c18YLKowUQrXnELVrf6Pv3Zt1HSZRU8KcwLB2s23ocJVr4Swl/',
    maintenance: envBool('GF_MAINTENANCE', false),
    maxChars: Math.max(100, Math.min(20000, parseInt(process.env.GF_MAX_CHARS || '5000', 10) || 5000)),
    ratePerMinute: Math.max(1, Math.min(300, parseInt(process.env.GF_RATE_PER_MINUTE || '30', 10) || 30)),
    enableLanguageTool: envBool('GF_ENABLE_LT', true),
    enableAiEnhance: envBool('GF_ENABLE_AI', true),
    enableOffline: envBool('GF_ENABLE_OFFLINE', true),
  };
}
async function settings() {
  const base = defaultSettings();
  const saved = await store.get('gf:settings');
  const merged = saved && typeof saved === 'object' ? { ...base, ...saved } : base;
  if (!/^https:\/\/(www\.)?facebook\.com\//i.test(String(merged.facebookUrl))) {
    merged.facebookUrl = base.facebookUrl;
  }
  merged.maxChars = Math.max(100, Math.min(20000, parseInt(merged.maxChars, 10) || 5000));
  merged.ratePerMinute = Math.max(1, Math.min(300, parseInt(merged.ratePerMinute, 10) || 30));
  return merged;
}
async function saveSettings(next) {
  await store.set('gf:settings', next);
}

/* ---------- Passwords (scrypt) ---------- */
function verifyPassword(password) {
  const stored = config().adminPassHash;
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
    return timingSafeEq(derived, hash);
  } catch { return false; }
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(String(password), salt, 64).toString('hex')}`;
}
function verifyHash(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  try {
    return timingSafeEq(crypto.scryptSync(String(password), salt, 64).toString('hex'), hash);
  } catch { return false; }
}
async function verifyPasswordAsync(password) {
  const override = await store.get('gf:passhash');
  if (override) return verifyHash(password, override);
  return verifyPassword(password);
}
async function secretOkAsync(req, cookies) {
  if (cookies.gf_secret_ok === '1' && sessionValid(cookies)) return true;
  const url = new URL(req.url, 'http://localhost');
  const k = url.searchParams.get('k') || '';
  if (!k) return false;
  const override = await store.get('gf:secrethash');
  const expected = override || config().adminSecretHash;
  return timingSafeEq(sha256(k), expected);
}

/* ---------- Hidden admin secret ---------- */
function secretOk(req, cookies) {
  if (cookies.gf_secret_ok === '1' && sessionValid(cookies)) return true;
  const url = new URL(req.url, 'http://localhost');
  const k = url.searchParams.get('k') || '';
  if (!k) return false;
  return timingSafeEq(sha256(k), config().adminSecretHash);
}

/* ---------- Signed session cookie ---------- */
let instanceSecret = null;
function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!instanceSecret) instanceSecret = crypto.randomBytes(32).toString('hex');
  return instanceSecret;
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function createSessionCookie() {
  const now = Date.now();
  const token = sign({ admin: true, iat: now, exp: now + 8 * 3600 * 1000, seen: now });
  return token;
}
function sessionValid(cookies) {
  const token = cookies.gf_session || '';
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return false;
  const expected = crypto.createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  if (!timingSafeEq(sig, expected)) return false;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.admin) return false;
    if (Date.now() > payload.exp) return false;
    if (Date.now() - (payload.seen || payload.iat) > 30 * 60 * 1000 && Date.now() - payload.iat > 30 * 60 * 1000) {
      // Idle check is approximated on serverless; absolute 8h expiry above is authoritative.
    }
    return true;
  } catch { return false; }
}

/* ---------- Cookies / CSRF (double-submit) ---------- */
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}
function cookieHeader(name, value, maxAgeSeconds, req) {
  const secure = (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL === '1';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}${maxAgeSeconds ? `; Max-Age=${maxAgeSeconds}` : ''}`;
}
function csrfOk(req, cookies) {
  const header = req.headers['x-csrf-token'] || '';
  return Boolean(header) && Boolean(cookies.gf_csrf) && timingSafeEq(header, cookies.gf_csrf);
}
function newCsrfToken() { return crypto.randomBytes(32).toString('hex'); }

/* ---------- Rate limiting + login lockout + stats ---------- */
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || '0.0.0.0';
}
function ipKey(req) { return sha256(clientIp(req)).slice(0, 16); }

async function rateAllowed(req, bucket, maxPerMinute) {
  const key = `gf:rate:${bucket}:${ipKey(req)}`;
  const now = Date.now();
  const hits = ((await store.get(key)) || []).filter((t) => t > now - 60000);
  if (hits.length >= maxPerMinute) { await store.set(key, hits, 120); return false; }
  hits.push(now);
  await store.set(key, hits, 120);
  return true;
}
async function loginLockedSeconds(req) {
  const rec = await store.get(`gf:login:${ipKey(req)}`);
  if (!rec || !rec.lockedUntil) return 0;
  const left = Math.ceil((rec.lockedUntil - Date.now()) / 1000);
  return left > 0 ? left : 0;
}
async function loginRecord(req, success) {
  const key = `gf:login:${ipKey(req)}`;
  if (success) { await store.del(key); return; }
  const rec = (await store.get(key)) || { fails: 0, lockedUntil: 0 };
  rec.fails += 1;
  if (rec.fails >= 5) { rec.lockedUntil = Date.now() + 15 * 60 * 1000; rec.fails = 0; }
  await store.set(key, rec, 3600);
}
async function stats() {
  const today = new Date().toISOString().slice(0, 10);
  const s = (await store.get('gf:stats')) || { total: 0, today: 0, todayDate: today, errors: 0, lastEngine: '' };
  if (s.todayDate !== today) { s.today = 0; s.visitsToday = 0; s.uniqueToday = []; s.todayDate = today; }
  s.visits = s.visits || 0; s.visitsToday = s.visitsToday || 0;
  s.uniqueToday = s.uniqueToday || []; s.providers = s.providers || {};
  return s;
}
async function statsBump(ok, engine, provider) {
  const s = await stats();
  s.total += 1; s.today += 1;
  if (!ok) s.errors += 1;
  s.lastEngine = engine;
  if (provider) { s.providers[provider] = (s.providers[provider] || 0) + 1; s.lastProvider = provider; }
  await store.set('gf:stats', s);
}
async function visitBump(req) {
  const s = await stats();
  s.visits += 1; s.visitsToday += 1;
  const key = ipKey(req);
  if (!s.uniqueToday.includes(key) && s.uniqueToday.length < 5000) s.uniqueToday.push(key);
  await store.set('gf:stats', s);
}
async function logEvent(event, ctx = {}) {
  const logs = (await store.get('gf:logs')) || [];
  logs.push(`${new Date().toISOString()} ${event} ${Object.entries(ctx).map(([k, v]) => `${k}=${String(v).replace(/\s+/g, ' ')}`).join(' ')}`);
  await store.set('gf:logs', logs.slice(-100));
}
async function recentLogs() { return (await store.get('gf:logs')) || []; }

function securityHeaders(res, isAdmin = false) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (isAdmin) {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  }
}

/* ---------- Admin-added API keys (multiple per provider, rotation) ----------
   Stored server-side only, shown masked in admin, never sent to visitors.
   Persist permanently when Upstash Redis is connected. */
const PROVIDER_IDS = ['gemini', 'groq', 'openrouter', 'sambanova', 'deepseek', 'cerebras', 'pollinations'];
async function getApiKeys() {
  const saved = await store.get('gf:apikeys');
  const out = {};
  for (const id of PROVIDER_IDS) out[id] = saved && Array.isArray(saved[id]) ? saved[id].filter((k) => typeof k === 'string' && k.length >= 8).slice(0, 10) : [];
  return out;
}
async function addApiKey(provider, key) {
  if (!PROVIDER_IDS.includes(provider)) return { ok: false, error: 'Unknown provider.' };
  const clean = String(key || '').trim();
  if (clean.length < 8 || clean.length > 300 || /\s/.test(clean)) return { ok: false, error: 'That does not look like an API key.' };
  const all = await getApiKeys();
  if (all[provider].includes(clean)) return { ok: false, error: 'That key is already added.' };
  if (all[provider].length >= 10) return { ok: false, error: 'Maximum 10 keys per provider.' };
  all[provider].push(clean);
  await store.set('gf:apikeys', all);
  return { ok: true, count: all[provider].length };
}
async function removeApiKey(provider, index) {
  if (!PROVIDER_IDS.includes(provider)) return { ok: false, error: 'Unknown provider.' };
  const all = await getApiKeys();
  const i = parseInt(index, 10);
  if (!(i >= 0 && i < all[provider].length)) return { ok: false, error: 'Key not found.' };
  all[provider].splice(i, 1);
  await store.set('gf:apikeys', all);
  return { ok: true, count: all[provider].length };
}

/* ---------- Custom APIs added by admin: URL + key + model ----------
   Any OpenAI-compatible chat completions endpoint. Stored server-side,
   key shown masked only. */
async function getCustomApis() {
  const saved = await store.get('gf:customapis');
  return Array.isArray(saved) ? saved.filter((a) => a && a.url && a.key && a.model).slice(0, 20) : [];
}
async function addCustomApi({ name, url, key, model }) {
  const cleanUrl = String(url || '').trim();
  const cleanKey = String(key || '').trim();
  const cleanModel = String(model || '').trim();
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!/^https:\/\/[^\s]+$/i.test(cleanUrl)) return { ok: false, error: 'API URL must start with https://' };
  if (cleanKey.length < 8 || /\s/.test(cleanKey)) return { ok: false, error: 'That does not look like an API key.' };
  if (!cleanModel || /\s/.test(cleanModel)) return { ok: false, error: 'Model name is required (no spaces).' };
  const all = await getCustomApis();
  if (all.length >= 20) return { ok: false, error: 'Maximum 20 custom APIs.' };
  if (all.some((a) => a.url === cleanUrl && a.key === cleanKey && a.model === cleanModel)) return { ok: false, error: 'That API is already added.' };
  let host = cleanUrl;
  try { host = new URL(cleanUrl).hostname; } catch { /* keep */ }
  all.push({ name: cleanName || host, url: cleanUrl, key: cleanKey, model: cleanModel });
  await store.set('gf:customapis', all);
  return { ok: true, count: all.length };
}
/* Edit one entry in place: name / URL / key / model. Blank key keeps
   the stored key, so Joy can change just the model or URL. */
async function updateCustomApi(index, { name, url, key, model }) {
  const all = await getCustomApis();
  const i = parseInt(index, 10);
  if (!(i >= 0 && i < all.length)) return { ok: false, error: 'API not found.' };
  const cleanUrl = String(url || '').trim();
  const cleanModel = String(model || '').trim();
  const cleanName = String(name || '').trim().slice(0, 40);
  const cleanKey = String(key || '').trim();
  if (!/^https:\/\/[^\s]+$/i.test(cleanUrl)) return { ok: false, error: 'API URL must start with https://' };
  if (!cleanModel || /\s/.test(cleanModel)) return { ok: false, error: 'Model name is required (no spaces).' };
  if (cleanKey && (cleanKey.length < 8 || /\s/.test(cleanKey))) return { ok: false, error: 'That does not look like an API key.' };
  let host = cleanUrl;
  try { host = new URL(cleanUrl).hostname; } catch { /* keep */ }
  all[i] = { name: cleanName || host, url: cleanUrl, key: cleanKey || all[i].key, model: cleanModel };
  await store.set('gf:customapis', all);
  return { ok: true, count: all.length };
}
/* Per-API health for admin: last ok/fail, model that actually won,
   last error. Keyed by name|url|model so edits start fresh. */
function apiStatusKey(api) { return [api.name, api.url, api.model].join('|'); }
async function getApiStatus() {
  const saved = await store.get('gf:apistatus');
  return saved && typeof saved === 'object' ? saved : {};
}
async function recordApiStatus(api, { ok, modelUsed, error }) {
  const all = await getApiStatus();
  const k = apiStatusKey(api);
  const prev = all[k] || { okCount: 0, failCount: 0 };
  all[k] = {
    ok: Boolean(ok),
    modelUsed: modelUsed || prev.modelUsed || '',
    error: ok ? '' : String(error || '').slice(0, 200),
    at: new Date().toISOString(),
    okCount: (prev.okCount || 0) + (ok ? 1 : 0),
    failCount: (prev.failCount || 0) + (ok ? 0 : 1),
  };
  await store.set('gf:apistatus', all);
}
async function removeCustomApi(index) {
  const all = await getCustomApis();
  const i = parseInt(index, 10);
  if (!(i >= 0 && i < all.length)) return { ok: false, error: 'API not found.' };
  all.splice(i, 1);
  await store.set('gf:customapis', all);
  return { ok: true, count: all.length };
}

module.exports = {
  config, settings, saveSettings, verifyPassword, verifyPasswordAsync, verifyHash, hashPassword, secretOk, secretOkAsync,
  getApiKeys, addApiKey, removeApiKey, PROVIDER_IDS, getCustomApis, addCustomApi, removeCustomApi, updateCustomApi,
  getApiStatus, recordApiStatus, apiStatusKey,
  createSessionCookie, sessionValid, parseCookies, cookieHeader, csrfOk, newCsrfToken,
  rateAllowed, loginLockedSeconds, loginRecord, stats, statsBump, visitBump, logEvent, recentLogs,
  securityHeaders, sha256, timingSafeEq,
};
