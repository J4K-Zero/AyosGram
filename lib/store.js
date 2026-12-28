'use strict';
/**
 * Tiny key-value store.
 * - Default: in-memory (per serverless instance; resets on redeploy).
 * - Persistent option: set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 *   (free Upstash Redis from the Vercel Marketplace) and settings/stats/
 *   rate limits survive across instances and deploys.
 */
const memory = new Map();
function redisUrl() { return process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || ''; }
function redisToken() { return process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || ''; }

function upstashConfigured() {
  return Boolean(redisUrl() && redisToken());
}
async function upstash(command) {
  const res = await fetch(redisUrl(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redisToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  const data = await res.json();
  return data.result;
}

async function get(key) {
  if (upstashConfigured()) {
    try {
      const v = await upstash(['GET', key]);
      return v === null || v === undefined ? null : JSON.parse(v);
    } catch { /* fall through to memory */ }
  }
  const entry = memory.get(key);
  if (!entry) return null;
  if (entry.expires && entry.expires < Date.now()) { memory.delete(key); return null; }
  return entry.value;
}
async function set(key, value, ttlSeconds) {
  memory.set(key, { value, expires: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null });
  if (upstashConfigured()) {
    try {
      const cmd = ['SET', key, JSON.stringify(value)];
      if (ttlSeconds) cmd.push('EX', String(ttlSeconds));
      await upstash(cmd);
    } catch { /* memory copy already saved */ }
  }
}
async function del(key) {
  memory.delete(key);
  if (upstashConfigured()) { try { await upstash(['DEL', key]); } catch { /* ignore */ } }
}

module.exports = { get, set, del, upstashConfigured };
