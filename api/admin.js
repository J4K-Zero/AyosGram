'use strict';
/**
 * Hidden admin. Without the secret key (?k=...) or a valid admin session,
 * every route here returns a plain 404 — like the page does not exist.
 */
const crypto = require('crypto');
const auth = require('../lib/auth');
const store = require('../lib/store');
const visitors = require('../lib/visitors');
const { fixGrammar, PROVIDER_INFO, testCustomApi } = require('../lib/grammar');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function notFound(res) {
  res.status(404).setHeader('Content-Type', 'text/html; charset=UTF-8');
  return res.end('<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>404 Not Found</title></head><body style="font-family:sans-serif;text-align:center;padding:60px 20px"><h1>404</h1><p>The page you requested could not be found.</p></body></html>');
}
function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}

const CSS = `*{box-sizing:border-box}body{font-family:-apple-system,'Segoe UI',Roboto,sans-serif;background:#faf8f5;color:#1a1a1a;margin:0;padding:20px}
.wrap{max-width:860px;margin:0 auto}header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}
h1{font-size:22px;margin:0}h2{font-size:15px;margin:0 0 12px}.card{background:#fffefb;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.05);padding:18px;margin-bottom:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.stat{background:#faf8f5;border-radius:12px;padding:14px}.stat b{font-size:24px;display:block}.stat span{font-size:12px;color:#8a857e}
label{display:block;font-size:12px;font-weight:600;letter-spacing:.4px;text-transform:uppercase;color:#a09a92;margin:14px 0 6px}
input[type=text],input[type=url],input[type=number],input[type=password]{width:100%;padding:11px;border:1px solid #e8e4de;border-radius:10px;font-size:15px;background:#fff}
.check{display:flex;gap:8px;align-items:flex-start;font-size:14px;margin-top:10px;text-transform:none;letter-spacing:0;color:#1a1a1a;font-weight:500}.check small{display:block;color:#8a857e;font-weight:400}
button,.btn{background:#007aff;color:#fff;border:none;border-radius:11px;padding:12px 18px;font-size:15px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-block}
.btn.secondary,button.secondary{background:#f0ede8;color:#1a1a1a}button.danger{background:#b3261e}
.flash{border-radius:11px;padding:12px 14px;font-size:14px;margin-bottom:14px;display:none}.flash.ok{background:#e6f4ea;color:#137333}.flash.err{background:#fdecea;color:#b3261e}
.secret{background:#1a1a1a;color:#7ee2a0;border-radius:11px;padding:12px 14px;font-family:ui-monospace,Menlo,monospace;font-size:13px;word-break:break-all;margin-top:10px;white-space:pre-wrap}
pre{background:#faf8f5;border-radius:11px;padding:12px;font-size:12px;overflow:auto;max-height:260px;white-space:pre-wrap}
.hint{font-size:13px;color:#8a857e;line-height:1.55}.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.testout{font-family:Georgia,serif;font-size:16px;background:#faf8f5;border-radius:11px;padding:12px;margin-top:10px;line-height:1.6;display:none}
.login-wrap{display:flex;align-items:center;justify-content:center;min-height:90dvh}.login-card{background:#fffefb;border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.07);padding:28px;width:100%;max-width:360px}
.login-card h1{font-size:20px}.login-card .sub{color:#8a857e;font-size:13px;margin:4px 0 8px}.login-card button{width:100%;margin-top:20px}
.burger{background:#fffefb;border:1px solid #e8e4de;border-radius:11px;width:46px;height:46px;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;cursor:pointer;padding:0}
.burger span{display:block;width:20px;height:2.5px;border-radius:2px;background:#1a1a1a}
.drawer{position:fixed;top:0;left:0;height:100dvh;width:min(300px,85vw);background:#fffefb;box-shadow:2px 0 24px rgba(0,0,0,.14);transform:translateX(-105%);transition:transform .28s cubic-bezier(.22,1,.36,1);z-index:50;padding:20px 16px;overflow:auto}
.drawer.open{transform:translateX(0)}
.drawer h2{font-size:16px;margin:0 0 4px}.drawer .sub{font-size:12px;color:#8a857e;margin-bottom:14px}
.drawer a{display:block;padding:12px 12px;border-radius:10px;color:#1a1a1a;text-decoration:none;font-size:15px;font-weight:500}
.drawer a:hover{background:#faf8f5}.drawer a small{display:block;font-size:12px;color:#8a857e;font-weight:400;margin-top:2px}
.scrim{position:fixed;inset:0;background:rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .28s;z-index:49}
.scrim.open{opacity:1;pointer-events:auto}
.apirow{display:flex;justify-content:space-between;gap:12px;padding:10px 2px;border-bottom:1px solid #f0ede8;font-size:14px}
.apirow:last-child{border-bottom:none}.apirow b{font-variant-numeric:tabular-nums}
.brand{display:flex;align-items:center;gap:12px}.logo-tile{width:52px;height:52px;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(24,119,242,.18);flex:none;overflow:hidden}.logo-tile img{width:44px;height:44px;object-fit:contain}
.logo-tile.sm{width:40px;height:40px;border-radius:11px}.logo-tile.sm img{width:34px;height:34px}
.grad{background:linear-gradient(90deg,#1877F2,#00A3FF,#7B5CFF);-webkit-background-clip:text;background-clip:text;color:transparent}
.login-brand{display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:6px}.login-brand .logo-tile{width:72px;height:72px;border-radius:19px;margin-bottom:14px}.login-brand .logo-tile img{width:60px;height:60px}
input{color:inherit}input:focus{outline:2px solid #00A3FF;outline-offset:1px;border-color:transparent}
@media (prefers-color-scheme:dark){body{background:#313338;color:#f2f3f5}.card,.login-card,.drawer,.burger{background:#383A40;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.stat,pre,.testout{background:#2b2d31}.stat span,.hint,.login-card .sub,.drawer .sub,.drawer a small{color:#b5bac1}label{color:#b5bac1}
input[type=text],input[type=url],input[type=number],input[type=password]{background:#1e1f22;border-color:#1e1f22;color:#f2f3f5}
.btn.secondary,button.secondary{background:#2b2d31;color:#f2f3f5}.burger{border-color:#2b2d31}.burger span{background:#f2f3f5}
.drawer a{color:#f2f3f5}.drawer a:hover{background:#2b2d31}.apirow{border-bottom-color:#2b2d31}.check{color:#f2f3f5}}
/* v7.7 dashboard shell: sidebar + topbar + KPI cards (template-inspired) */
.wrap{max-width:1040px}header{position:sticky;top:0;z-index:40;padding:12px 0;background:inherit}
.card{border:1px solid rgba(127,127,127,.14);border-radius:18px;padding:20px}
.card h2{display:flex;align-items:center;gap:9px;font-size:16px}.card h2::before{display:none}
.grid{grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.stat{border-radius:16px;padding:16px;position:relative;overflow:hidden;border:1px solid rgba(127,127,127,.12)}
.stat::after{display:none}
.stat b{font-size:28px;letter-spacing:-.5px}.stat span{font-size:12px;text-transform:uppercase;letter-spacing:.5px}
.pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#e6f4ea;color:#137333}
.pill.warn{background:#fef7e0;color:#b06000}
.apibar{height:8px;border-radius:4px;background:rgba(127,127,127,.18);margin:4px 0 10px;overflow:hidden}
.apibar i{display:block;height:100%;border-radius:4px;background:rgba(127,127,127,.6)}
.drawer a{border-left:3px solid transparent}.drawer a:hover{border-left-color:#00A3FF}
@media (min-width:1024px){.drawer{transform:none;box-shadow:none;border-right:1px solid rgba(127,127,127,.16);width:264px}
.wrap{margin-left:284px;max-width:1000px}.burger{display:none}.scrim{display:none}}
@media (prefers-color-scheme:dark){.pill{background:#1e3a2a;color:#7ee2a0}.pill.warn{background:#3a2f14;color:#f5c542}}
/* v7.8 clean containers: every button/action in its own box */
.btnbox{display:flex;gap:10px;flex-wrap:wrap;align-items:center;background:rgba(127,127,127,.08);border:1px solid rgba(127,127,127,.14);border-radius:14px;padding:12px;margin-top:14px}
.btnbox button,.btnbox .btn{flex:1;min-width:150px;text-align:center}
.keybox{border:1px solid rgba(127,127,127,.16);border-radius:16px;padding:16px;margin-bottom:12px}
.keybox h3{margin:0;font-size:15px}.keybox .free{font-size:12px;opacity:.65;margin:2px 0 10px}
.keybox .addrow{display:flex;gap:8px}.keybox .addrow input{flex:1;min-width:0}.keybox .addrow button{flex:none}
.chip{display:inline-flex;align-items:center;gap:8px;background:rgba(0,163,255,.12);border-radius:999px;padding:5px 6px 5px 12px;font-family:ui-monospace,Menlo,monospace;font-size:12px;margin:0 6px 8px 0}
.chip button{padding:2px 9px;font-size:12px;border-radius:999px;background:#b3261e}
.getkey{font-size:13px;font-weight:600;color:#00A3FF;text-decoration:none}
/* v7.9: one section at a time + solid sticky header (no overlap) */
.section{display:none}.section.active{display:block;animation:fadeIn .25s ease}
@keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
header{background:#faf8f5;margin:0 -20px 16px;padding:14px 20px;border-bottom:1px solid rgba(127,127,127,.16)}
.drawer a.active{background:rgba(0,163,255,.14);border-left-color:#00A3FF}
@media (prefers-color-scheme:dark){header{background:#313338}}
/* v7.11 compact header, colored menu containers, pixel-style dashboard */
header{padding:10px 16px;margin-bottom:12px}header h1{font-size:18px}
.burger{width:40px;height:40px;border-radius:10px;gap:4px}.burger span{width:17px;height:2px}
header .btn,header button{padding:8px 13px;font-size:13px;border-radius:9px}
.drawer a{margin-bottom:8px;border:1px solid rgba(127,127,127,.18);background:rgba(127,127,127,.06);border-radius:12px}
.drawer a.active{background:rgba(127,127,127,.22)}
#dashboard .stat{border:2px solid rgba(127,127,127,.35);border-radius:6px;box-shadow:4px 4px 0 rgba(127,127,127,.35)}
#dashboard .stat::after{display:none}
#dashboard .stat b{font-family:ui-monospace,Menlo,monospace}
#visitors .stat{border:2px solid rgba(127,127,127,.35);border-radius:6px;box-shadow:4px 4px 0 rgba(127,127,127,.35)}
.emptybox{border:2px dashed rgba(127,127,127,.4);border-radius:14px;padding:18px;text-align:center}
.apicount{display:flex;align-items:center;gap:10px;border:1px solid rgba(127,127,127,.18);border-radius:12px;padding:12px 14px;margin-bottom:12px;background:rgba(127,127,127,.06)}
.apicount b{font-size:20px;font-family:ui-monospace,Menlo,monospace}
/* v7.27 clean admin: Scram-style buttons, flat stats, user rows */
button,.btn{background:#171A1C;color:#fff;border-radius:10px;text-transform:uppercase;font-size:12px;font-weight:700;letter-spacing:.07em;padding:11px 16px;box-shadow:0 2px 6px rgba(0,0,0,.16)}
.btn.secondary,button.secondary{background:#FDFCF6;color:#171A1C;border:1px solid rgba(127,127,127,.25)}
button.danger{background:#B3261E}
.card{border-radius:16px;box-shadow:none}
#dashboard .stat,#visitors .stat{border:1px solid rgba(127,127,127,.16);border-radius:14px;box-shadow:none}
#dashboard .stat b{font-family:inherit}
.drawer a small{display:none}
.drawer a{padding:11px 12px;font-size:14px}
.btnbox{background:none;border:none;padding:0}
.keybox{border-radius:14px}
.userrow{border:1px solid rgba(127,127,127,.16);border-radius:14px;padding:12px 14px;margin-bottom:10px}
.user-main{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.user-main b{font-size:15px}
.user-when{margin-left:auto;font-size:12px;opacity:.6}
.user-meta{font-size:13px;opacity:.75;margin-top:4px;word-break:break-word}
.user-ua{font-size:11px;opacity:.45;margin-top:6px;word-break:break-all;font-family:ui-monospace,Menlo,monospace}
@media (prefers-color-scheme:dark){button,.btn{background:#F2F3F5;color:#171A1C}.btn.secondary,button.secondary{background:#43454D;color:#F2F3F5}button.danger{background:#B3261E;color:#fff}}
.ic{width:18px;height:18px;flex:none;vertical-align:-3px}
.drawer a{display:flex;align-items:center;gap:11px}
.drawer a .ic{opacity:.75}
.drawer a.active .ic{opacity:1}
.drawer-brand{display:flex;align-items:center;gap:11px;padding:2px 4px 16px}
.drawer-brand h2{margin:0;font-size:17px}
.drawer-brand .sub{margin:0}
.card h2{display:flex;align-items:center;gap:9px}
.card h2 .ic{color:#0A84FF}
.testresult{margin-top:12px;border:1px solid rgba(127,127,127,.2);border-radius:12px;padding:12px 14px;font-size:13.5px}
.testresult.ok{border-color:rgba(52,199,89,.5);background:rgba(52,199,89,.08)}
.testresult.err{border-color:rgba(255,69,58,.5);background:rgba(255,69,58,.07)}
.tr-row{display:flex;gap:14px;padding:5px 0;border-bottom:1px solid rgba(127,127,127,.12)}
.tr-row:last-child{border-bottom:none}
.tr-row span{flex:none;width:92px;opacity:.6;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding-top:2px}
.tr-row b{font-weight:500;word-break:break-word;min-width:0}
button:disabled{opacity:.55;cursor:wait}
body{padding-top:0}
header{position:sticky;top:0;z-index:45;margin:0 -20px 14px;padding:12px 20px}
.fixitem{border:1px solid rgba(127,127,127,.16);border-radius:12px;padding:11px 13px;margin-bottom:9px}
.fix-in{font-size:13.5px;opacity:.65;white-space:pre-wrap;word-break:break-word}
.fix-out{font-size:14.5px;white-space:pre-wrap;word-break:break-word;margin-top:3px}
.fix-meta{font-size:12px;opacity:.6;margin-top:6px}
details.userfixes{margin-top:10px}
details.userfixes summary{cursor:pointer;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.75;padding:6px 0}
details.userfixes .fixitem{margin-top:8px}
.scrollbox{max-height:58dvh;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-right:2px}
.histbtn{margin-top:10px;padding:8px 14px}
.popup{position:fixed;inset:0;background:rgba(0,0,0,.5);display:none;align-items:flex-end;justify-content:center;z-index:80}
.popup.open{display:flex}
.popup-card{background:#fffefb;color:#1a1a1a;width:100%;max-width:560px;max-height:84dvh;border-radius:18px 18px 0 0;padding:16px;display:flex;flex-direction:column}
@media(min-width:640px){.popup{align-items:center}.popup-card{border-radius:18px}}
.popup-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:none;padding-bottom:10px;border-bottom:1px solid rgba(127,127,127,.18)}
.popup-head b{font-size:16px}
.popup-sub{font-size:12.5px;opacity:.65;margin-top:2px}
.popup-body{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-top:12px;min-height:0}
@media(prefers-color-scheme:dark){.popup-card{background:#383A40;color:#f2f3f5}}
`;


const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3"/><path d="M12 10v8"/><path d="M17 6v12"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9.5-9.5"/><path d="M16 6l3 3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  shield: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/><path d="m9 11.5 2 2 4-4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  flask: '<path d="M10 2v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 8V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
};
function icon(name, cls) {
  return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

function loginPage(k) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><link rel="icon" type="image/png" href="/logo.png"><title>Admin — Sign in</title><style>${CSS}</style></head><body>
<div class="login-wrap"><form class="login-card" id="loginForm">
<div class="login-brand"><div class="logo-tile"><img src="/logo.png" alt="AyosGram logo"></div>
<h1><span class="grad">AyosGram</span> Admin</h1><p class="sub">Control panel</p></div>
<label for="u">Username</label><input id="u" name="username" type="text" required autocomplete="username">
<label for="p">Password</label><input id="p" name="password" type="password" required autocomplete="current-password">
<div class="flash err" id="err"></div>
<button type="submit">Sign in</button>
<p class="hint" style="text-align:center;margin-top:14px">Protected area. Attempts are logged and rate-limited.</p>
</form></div>
<script>
const K = ${JSON.stringify(k)};
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = document.getElementById('err');
  const csrfRes = await fetch('/api/csrf'); const csrfData = await csrfRes.json();
  const res = await fetch('/api/admin?k=' + encodeURIComponent(K), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfData.csrf },
    body: JSON.stringify({ action: 'login', username: document.getElementById('u').value, password: document.getElementById('p').value })
  });
  const data = await res.json().catch(() => ({}));
  if (data.ok) { location.href = '/admin'; return; }
  err.textContent = data.error || 'Sign in failed.'; err.style.display = 'block';
});
</script></body></html>`;
}

async function dashboardPage() {
  const s = await auth.settings();
  const st = await auth.stats();
  const logs = await auth.recentLogs();
  const persistent = store.upstashConfigured();
  const customApis = await auth.getCustomApis();
  const userList = await visitors.recentVisitors();
  const fixList = await visitors.recentFixes();
  const userKey = (x) => (x.ip + '|' + x.device + '|' + x.browser).toLowerCase();
  const fixesByUser = {};
  for (const fx of fixList) { const k = userKey(fx); (fixesByUser[k] = fixesByUser[k] || []).push(fx); }
  const mergedUsers = [];
  const seenUsers = {};
  for (const u of userList) {
    const k = userKey(u);
    if (seenUsers[k]) { seenUsers[k].visits += u.visits || 0; continue; }
    const copy = { ...u, key: k };
    seenUsers[k] = copy; mergedUsers.push(copy);
  }
  const ago = (t) => { const s = Math.max(0, Math.floor((Date.now()-t)/1000)); if (s<60) return s+'s ago'; if (s<3600) return Math.floor(s/60)+'m ago'; if (s<86400) return Math.floor(s/3600)+'h ago'; return Math.floor(s/86400)+'d ago'; };
  const chk = (v) => (v ? 'checked' : '');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><link rel="icon" type="image/png" href="/logo.png"><title>Admin — ${esc(s.siteTitle)}</title><style>${CSS}</style></head><body><div class="wrap">
<div class="scrim" id="scrim"></div>
<nav class="drawer" id="drawer" aria-label="Admin tools">
<div class="drawer-brand"><span class="logo-tile sm"><img src="/logo.png" alt=""></span><div><h2><span class="grad">AyosGram</span></h2><div class="sub">Admin panel</div></div></div>
<a href="#dashboard">${icon('dashboard')}Dashboard</a>
<a href="#users">${icon('users')}Users</a>
<a href="#fixes">${icon('list')}User fixes</a>
<a href="#apiusage">${icon('chart')}API usage</a>
<a href="#apikeys">${icon('key')}API keys</a>
<a href="#settings">${icon('settings')}Site settings</a>
<a href="#security">${icon('shield')}Security</a>
<a href="#logs">${icon('list')}Activity log</a>
<a href="/" target="_blank" rel="noopener">${icon('external')}View site</a>
</nav>
<header><div style="display:flex;align-items:center;gap:12px"><button type="button" class="burger" id="burgerBtn" aria-label="Open admin menu"><span></span><span></span><span></span></button><h1><span class="grad">${esc(s.siteTitle)}</span> Admin</h1></div>
<div><a class="btn secondary" href="/" target="_blank" rel="noopener">View site</a>
<button class="secondary" id="logoutBtn" type="button">Sign out</button></div></header>
<div class="flash" id="flash"></div>
<div class="popup" id="histPopup" role="dialog" aria-modal="true" aria-label="User history">
<div class="popup-card">
<div class="popup-head"><div><b id="histTitle">History</b><div class="popup-sub" id="histSub"></div></div>
<button type="button" class="secondary" id="histClose">Close</button></div>
<div class="popup-body" id="histBody"></div>
</div></div>
<script>window.__USERS__ = ${JSON.stringify(mergedUsers.map((u) => ({ device: u.device, browser: u.browser, os: u.os, ip: u.ip, location: u.location || '', fixes: (fixesByUser[u.key] || []).slice(0, 50).map((fx) => ({ input: fx.input, corrected: fx.corrected, at: fx.at })) }))).replace(/</g, '\\u003c')};</script>


<div class="card section" id="dashboard"><h2>${icon('dashboard')} Dashboard</h2>
<div class="grid">
<div class="stat"><b>${st.total.toLocaleString()}</b><span>Total fixes</span></div>
<div class="stat"><b>${st.today.toLocaleString()}</b><span>Fixes today</span></div>
<div class="stat"><b>${st.errors.toLocaleString()}</b><span>Errors</span></div>
<div class="stat"><b>${(st.visits||0).toLocaleString()}</b><span>Total visits</span></div>
<div class="stat"><b>${(st.uniqueToday||[]).length.toLocaleString()}</b><span>Unique today</span></div>
<div class="stat"><b>${mergedUsers.length.toLocaleString()}</b><span>Known users</span></div>
<div class="stat"><b style="font-size:15px;padding-top:6px">${esc(st.lastEngine || '—')}</b><span>Last engine</span></div>
</div>
<p class="hint" style="margin-top:12px">Storage: ${persistent ? '<span class="pill">Persistent</span>' : '<span class="pill warn">Memory only</span> Connect Upstash Redis in Vercel Storage for permanent data.'} Status: ${s.maintenance ? '<span class="pill warn">Maintenance mode ON</span>' : '<span class="pill">Live</span>'}</p>
<div class="btnbox"><button type="button" class="secondary" id="testBtn">Test grammar engine</button></div>
<div class="testout" id="testOut"></div>
</div>



<div class="card section" id="users"><h2>${icon('users')} Users</h2>
<input id="userSearch" type="text" placeholder="Search device, IP, location…" autocomplete="off">
<div id="userList" class="scrollbox" style="margin-top:12px">
${mergedUsers.length ? mergedUsers.map((u, ui) => `
<div class="userrow" data-search="${esc((u.device+' '+u.browser+' '+u.os+' '+u.ip+' '+u.location).toLowerCase())}">
<div class="user-main"><b>${esc(u.device)}</b><span class="pill">${esc(u.browser)}</span><span class="user-when">${ago(u.lastSeen)}</span></div>
<div class="user-meta">${esc(u.os)} · ${esc(u.ip)}${u.location ? ' · ' + esc(u.location) : ''} · ${u.visits} visit(s)</div>
<div class="user-ua">${esc(u.ua)}</div>
<button type="button" class="secondary histbtn" data-user="${ui}">History (${(fixesByUser[u.key] || []).length})</button>
</div>`).join('') : '<div class="emptybox"><b>No users yet</b><p class="hint">New visits appear here.</p></div>'}
</div>
</div>
<p class="hint" style="margin-top:12px">A visit is counted each time the site loads. Unique visitors are counted by a hashed IP per day — no personal data is stored. Counts persist permanently once Upstash Redis is connected.</p>
</div>


<div class="card section" id="fixes"><h2>${icon('list')} User fixes</h2>
<input id="fixSearch" type="text" placeholder="Search text, device, IP, location…" autocomplete="off">
<div id="fixList" class="scrollbox" style="margin-top:12px">
${fixList.length ? fixList.slice(0, 100).map((fx) => `
<div class="fixitem" data-search="${esc((fx.input+' '+fx.corrected+' '+fx.device+' '+fx.ip+' '+fx.location).toLowerCase())}">
<div class="fix-in">${esc(fx.input)}</div>
<div class="fix-out">${esc(fx.corrected)}</div>
<div class="fix-meta">${esc(fx.device)} · ${esc(fx.browser)} · ${esc(fx.ip)}${fx.location ? ' · ' + esc(fx.location) : ''} · ${ago(fx.at)}</div>
</div>`).join('') : '<div class="emptybox"><b>No fixes yet</b><p class="hint">Grammar fixes from users appear here.</p></div>'}
</div>
</div>

<div class="card section" id="apiusage"><h2>${icon('chart')} API usage</h2>
${Object.keys(st.providers||{}).length ? (() => { const rows = Object.entries(st.providers).sort((a,b)=>b[1]-a[1]); const max = rows[0][1] || 1; return rows.map(([name,count]) => `<div class="apirow"><span>${esc(name)}</span><b>${count.toLocaleString()} fix(es)</b></div><div class="apibar"><i style="width:${Math.max(4, Math.round(count/max*100))}%"></i></div>`).join(''); })() : '<p class="hint">No fixes recorded yet with provider tracking. Counts start from v7.1.</p>'}
<p class="hint" style="margin-top:12px">Last API used: <b>${esc(st.lastProvider || '—')}</b></p>
</div>

<div class="card section" id="apikeys"><h2>${icon('key')} API keys</h2>
<p class="hint">URL + key + model. OpenAI-compatible. Keys stay server-side, masked.</p>
<div class="apicount"><b>${customApis.length}</b><span>${customApis.length ? 'API(s) added mo — active lahat, nasa listahan sa baba' : 'Wala ka pang API na nilalagay'}</span></div>
<div class="keybox">
<h3>Add API</h3>
<label for="apiName">Name (optional)</label><input id="apiName" type="text" placeholder="e.g. My Gemini" maxlength="40">
<label for="apiUrl">API URL</label><input id="apiUrl" type="url" placeholder="https://api.example.com/v1/chat/completions" autocomplete="off">
<label for="apiKey">API key</label><input id="apiKey" type="password" placeholder="Paste API key" autocomplete="off">
<label for="apiModel">Model</label><input id="apiModel" type="text" placeholder="e.g. gemini-3.5-flash-lite" autocomplete="off">
<div class="btnbox"><button type="button" class="secondary" id="testFormApi">Test</button><button type="button" id="addCustomApi">Add API</button></div>
<div class="testresult" id="formTestResult" hidden></div>
</div>
${customApis.length ? customApis.map((a, i) => `
<div class="keybox">
<h3>${esc(a.name)} <span class="pill">Active</span></h3>
<p class="free">${esc(a.url)}<br>Key: ••••${esc(a.key.slice(-4))}</p>
<label>Model</label><div class="addrow"><input type="text" class="apiModelEdit" data-index="${i}" value="${esc(a.model)}" autocomplete="off"><button type="button" class="secondary saveModel" data-index="${i}">Save model</button></div>
<div class="btnbox"><button type="button" class="secondary testCustomApi" data-index="${i}">Test</button><button type="button" class="danger delCustomApi" data-index="${i}">Remove</button></div>
<div class="testresult" id="testResult${i}" hidden></div>
</div>`).join('') : '<div class="emptybox"><b>Wala ka pang nilalagay na API</b><p class="hint">0 APIs added. Mag-add ka sa form sa taas, lalabas dito ang listahan ng mga API mo.</p></div>'}
</div>

<form class="card section" id="settings"><h2>${icon('settings')} Site settings</h2>
<label for="t">Site title</label><input id="t" type="text" value="${esc(s.siteTitle)}" maxlength="60">
<label for="m">Max characters per fix</label><input id="m" type="number" value="${s.maxChars}" min="100" max="20000">
<label for="r">Rate limit (fixes per minute, per visitor)</label><input id="r" type="number" value="${s.ratePerMinute}" min="1" max="300">
<label class="check"><input type="checkbox" id="maint" ${chk(s.maintenance)}><span>Maintenance mode <small>Visitors see a maintenance notice; the fixer is paused.</small></span></label>
<div class="btnbox"><button type="submit">Save settings</button></div>
<div class="secret" id="envBlock" style="display:none"></div>
</form>

<div class="card section" id="security"><h2>${icon('shield')} Security</h2>
<p class="hint">Hidden panel. Session 8h. 5 failed logins = 15m lock.</p>
<form id="pwForm">
<label for="cp">Current password</label><input id="cp" type="password" required autocomplete="current-password">
<label for="np">New password (min. 10 characters)</label><input id="np" type="password" required autocomplete="new-password">
<label for="cf">Confirm new password</label><input id="cf" type="password" required autocomplete="new-password">
<div class="btnbox"><button type="submit">Change password</button></div>
<div class="secret" id="pwBlock" style="display:none"></div>
</form>
<div class="btnbox"><button type="button" class="secondary" id="regenBtn">Regenerate secret admin URL</button></div>
<div class="secret" id="secretBlock" style="display:none"></div>
</div>

<div class="card section" id="logs"><h2>${icon('list')} Recent activity log</h2>
<p class="hint">Counts and engines only. No submitted text.</p>
<pre>${esc(logs.length ? logs.slice(-30).join('\n') : 'No activity yet.')}</pre>
<div class="btnbox"><button type="button" class="danger" id="clearLogsBtn">Clear logs</button></div>
</div>
</div>
<script>
let CSRF = '';
async function getCsrf() { const r = await fetch('/api/csrf'); const d = await r.json(); CSRF = d.csrf; }
function flash(msg, ok) { const f = document.getElementById('flash'); f.textContent = msg; f.className = 'flash ' + (ok ? 'ok' : 'err'); f.style.display = 'block'; window.scrollTo({ top: 0, behavior: 'smooth' }); }
async function post(payload) {
  if (!CSRF) await getCsrf();
  const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF }, body: JSON.stringify(payload) });
  return res.json().catch(() => ({ ok: false, error: 'Request failed.' }));
}
getCsrf();
const drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim');
function setDrawer(open) { drawer.classList.toggle('open', open); scrim.classList.toggle('open', open); }
document.getElementById('burgerBtn').addEventListener('click', () => setDrawer(true));
scrim.addEventListener('click', () => setDrawer(false));
function showSection(id) {
  const target = document.getElementById(id) ? id : 'dashboard';
  document.querySelectorAll('.section').forEach((el) => el.classList.toggle('active', el.id === target));
  drawer.querySelectorAll('a[href^="#"]').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + target));
  window.scrollTo({ top: 0 });
}
drawer.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const id = a.getAttribute('href').slice(1);
  history.replaceState(null, '', '#' + id);
  showSection(id);
  setDrawer(false);
}));
showSection((location.hash || '#dashboard').slice(1));

const histPopup = document.getElementById('histPopup');
function agoText(ts) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return s + 's ago';
  const m = Math.round(s / 60); if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60); if (h < 24) return h + 'h ago';
  return Math.round(h / 24) + 'd ago';
}
document.querySelectorAll('.histbtn').forEach((btn) => btn.addEventListener('click', () => {
  const u = (window.__USERS__ || [])[parseInt(btn.dataset.user, 10)];
  if (!u) return;
  document.getElementById('histTitle').textContent = u.device + ' — History';
  document.getElementById('histSub').textContent = [u.browser, u.os, u.ip, u.location].filter(Boolean).join(' · ');
  const body = document.getElementById('histBody');
  body.innerHTML = u.fixes.length ? '' : '<div class="emptybox"><b>No history yet</b><p class="hint">This user has no grammar fixes yet.</p></div>';
  u.fixes.forEach((fx) => {
    const div = document.createElement('div'); div.className = 'fixitem';
    const i = document.createElement('div'); i.className = 'fix-in'; i.textContent = fx.input;
    const o = document.createElement('div'); o.className = 'fix-out'; o.textContent = fx.corrected;
    const m = document.createElement('div'); m.className = 'fix-meta'; m.textContent = agoText(fx.at);
    div.append(i, o, m); body.appendChild(div);
  });
  body.scrollTop = 0;
  histPopup.classList.add('open');
}));
document.getElementById('histClose').addEventListener('click', () => histPopup.classList.remove('open'));
histPopup.addEventListener('click', (e) => { if (e.target === histPopup) histPopup.classList.remove('open'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') histPopup.classList.remove('open'); });
const fixSearch = document.getElementById('fixSearch');
if (fixSearch) fixSearch.addEventListener('input', () => {
  const q = fixSearch.value.trim().toLowerCase();
  document.querySelectorAll('#fixList .fixitem').forEach((el) => {
    el.style.display = !q || el.dataset.search.includes(q) ? '' : 'none';
  });
});
const userSearch = document.getElementById('userSearch');
if (userSearch) userSearch.addEventListener('input', () => {
  const q = userSearch.value.toLowerCase();
  document.querySelectorAll('.userrow').forEach((r) => { r.style.display = r.dataset.search.includes(q) ? '' : 'none'; });
});
document.getElementById('logoutBtn').addEventListener('click', async () => { await post({ action: 'logout' }); location.href = '/'; });
document.getElementById('testBtn').addEventListener('click', async (e) => {
  const btn = e.currentTarget, box = document.getElementById('testOut');
  btn.disabled = true;
  const t0 = Date.now();
  box.style.display = 'block'; box.textContent = 'Testing… 0s';
  const tick = setInterval(() => { box.textContent = 'Testing… ' + Math.round((Date.now() - t0) / 1000) + 's'; }, 500);
  const d = await post({ action: 'test_engine' });
  clearInterval(tick); btn.disabled = false;
  if (d.ok) { box.innerHTML = '<b>Input:</b> ' + d.sample + '<br><b>Output:</b> ' + d.corrected + '<br><small>Engine: ' + d.engine + ' · ' + d.corrections + ' correction(s) · ' + Math.round((Date.now() - t0) / 100) / 10 + 's</small>'; }
  else { box.textContent = 'Exact error: ' + (d.error || 'Test failed.'); }
});
document.getElementById('settings').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = await post({ action: 'settings',
    siteTitle: document.getElementById('t').value, maxChars: document.getElementById('m').value,
    ratePerMinute: document.getElementById('r').value,
    maintenance: document.getElementById('maint').checked });
  if (d.ok) { flash('Settings saved — live now. For permanent storage, also paste these Environment Variables in Vercel (Settings → Environment Variables) and redeploy:', true);
    const b = document.getElementById('envBlock'); b.textContent = d.envBlock; b.style.display = 'block'; }
  else flash(d.error || 'Save failed.', false);
});
document.getElementById('addCustomApi').addEventListener('click', async () => {
  const d = await post({ action: 'add_custom_api',
    name: document.getElementById('apiName').value,
    url: document.getElementById('apiUrl').value,
    key: document.getElementById('apiKey').value,
    model: document.getElementById('apiModel').value });
  if (d.ok) { flash('API added and active now. Reloading…', true); setTimeout(() => location.reload(), 700); }
  else flash(d.error || 'Could not add API.', false);
});

function showTest(el, d) {
  el.hidden = false;
  el.className = 'testresult ' + (d.ok ? 'ok' : 'err');
  const rows = [
    ['Result', d.ok ? 'Working' : d.category],
    ['HTTP', d.status ? String(d.status) : '—'],
    ['Time', d.ms + ' ms'],
    ['URL used', d.urlUsed || '—'],
    ['Model', d.model || '—'],
    ['Exact error', d.ok ? (d.reply ? 'Reply: ' + d.reply : d.message) : d.message],
  ];
  if (d.detail) rows.push(['Detail', d.detail]);
  el.innerHTML = rows.map((r) => '<div class="tr-row"><span>' + r[0] + '</span><b></b></div>').join('');
  el.querySelectorAll('.tr-row b').forEach((b, i) => { b.textContent = rows[i][1]; });
}
async function runTest(btn, box, payload) {
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'Testing…';
  box.hidden = false; box.className = 'testresult';
  const t0 = Date.now(); box.textContent = 'Testing API… 0s';
  const tick = setInterval(() => { box.textContent = 'Testing API… ' + Math.round((Date.now() - t0) / 1000) + 's'; }, 500);
  const d = await post(payload);
  clearInterval(tick);
  btn.disabled = false; btn.textContent = old;
  if (d && d.result) showTest(box, d.result);
  else { box.className = 'testresult err'; box.textContent = (d && d.error) || 'Test failed.'; }
}
document.querySelectorAll('.testCustomApi').forEach((btn) => btn.addEventListener('click', () => {
  runTest(btn, document.getElementById('testResult' + btn.dataset.index),
    { action: 'test_custom_api', index: btn.dataset.index });
}));
const testFormBtn = document.getElementById('testFormApi');
if (testFormBtn) testFormBtn.addEventListener('click', () => {
  runTest(testFormBtn, document.getElementById('formTestResult'), {
    action: 'test_api_values',
    url: document.getElementById('apiUrl').value,
    key: document.getElementById('apiKey').value,
    model: document.getElementById('apiModel').value,
  });
});
document.querySelectorAll('.saveModel').forEach((btn) => btn.addEventListener('click', async () => {
  const input = document.querySelector('.apiModelEdit[data-index="' + btn.dataset.index + '"]');
  const d = await post({ action: 'update_custom_api_model', index: btn.dataset.index, model: input.value });
  if (d.ok) { flash('Model saved: ' + d.model, true); }
  else flash(d.error || 'Could not save model.', false);
}));
document.querySelectorAll('.delCustomApi').forEach((btn) => btn.addEventListener('click', async () => {
  if (!confirm('Remove this API?')) return;
  const d = await post({ action: 'remove_custom_api', index: btn.dataset.index });
  if (d.ok) { flash('API removed. Reloading…', true); setTimeout(() => location.reload(), 700); }
  else flash(d.error || 'Could not remove API.', false);
}));
document.getElementById('pwForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = await post({ action: 'change_password', current: document.getElementById('cp').value, next: document.getElementById('np').value, confirm: document.getElementById('cf').value });
  if (d.ok) { flash('Password changed. To keep it after redeploys, set this Environment Variable in Vercel and redeploy:', true);
    const b = document.getElementById('pwBlock'); b.textContent = 'ADMIN_PASS_HASH=' + d.passHash; b.style.display = 'block'; }
  else flash(d.error || 'Password change failed.', false);
});
document.getElementById('regenBtn').addEventListener('click', async () => {
  if (!confirm('Generate a new secret admin URL? The old one will stop working immediately.')) return;
  const d = await post({ action: 'regen_secret' });
  if (d.ok) { flash('New secret admin URL generated. Copy it now — it will not be shown again.', true);
    const b = document.getElementById('secretBlock'); b.textContent = location.origin + '/admin?k=' + d.secretKey + '\\n\\nFor permanent storage also set:\\nADMIN_SECRET_HASH=' + d.secretHash; b.style.display = 'block'; }
  else flash(d.error || 'Failed.', false);
});
document.getElementById('clearLogsBtn').addEventListener('click', async () => {
  if (!confirm('Clear all logs?')) return;
  const d = await post({ action: 'clear_logs' });
  flash(d.ok ? 'Logs cleared. Refresh to see the empty log.' : (d.error || 'Failed.'), d.ok);
});
</script></body></html>`;
}

module.exports = async (req, res) => {
  auth.securityHeaders(res, true);
  const cookies = auth.parseCookies(req);
  if (!(await auth.secretOkAsync(req, cookies))) {
    await auth.logEvent('admin_hidden_404', {});
    return notFound(res);
  }

  if (req.method === 'GET') {
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    if (!auth.sessionValid(cookies)) {
      const url = new URL(req.url, 'http://localhost');
      return res.status(200).end(loginPage(url.searchParams.get('k') || ''));
    }
    return res.status(200).end(await dashboardPage());
  }

  if (req.method !== 'POST') return notFound(res);
  if (!auth.csrfOk(req, cookies)) return res.status(403).json({ ok: false, error: 'Session expired. Please refresh and try again.' });
  const body = readBody(req);
  const action = String(body.action || '');

  if (action === 'login') {
    const locked = await auth.loginLockedSeconds(req);
    if (locked > 0) return res.status(429).json({ ok: false, error: `Too many failed attempts. Try again in ${Math.ceil(locked / 60)} minute(s).` });
    const userOk = auth.timingSafeEq(String(body.username || ''), auth.config().adminUser);
    const passOk = await auth.verifyPasswordAsync(String(body.password || ''));
    if (userOk && passOk) {
      await auth.loginRecord(req, true);
      await auth.logEvent('admin_login_ok', {});
      res.setHeader('Set-Cookie', [
        auth.cookieHeader('gf_session', auth.createSessionCookie(), 8 * 3600, req),
        auth.cookieHeader('gf_secret_ok', '1', 8 * 3600, req),
      ]);
      return res.status(200).json({ ok: true });
    }
    await auth.loginRecord(req, false);
    await auth.logEvent('admin_login_fail', {});
    return res.status(401).json({ ok: false, error: 'Invalid username or password.' });
  }

  if (!auth.sessionValid(cookies)) return res.status(401).json({ ok: false, error: 'Please sign in again.' });

  if (action === 'logout') {
    res.setHeader('Set-Cookie', [auth.cookieHeader('gf_session', '', 0, req), auth.cookieHeader('gf_secret_ok', '', 0, req)]);
    return res.status(200).json({ ok: true });
  }
  if (action === 'settings') {
    const current = await auth.settings();
    const next = {
      ...current,
      siteTitle: String(body.siteTitle || 'AyosGram').trim().slice(0, 60) || 'AyosGram',
      maintenance: Boolean(body.maintenance),
      maxChars: Math.max(100, Math.min(20000, parseInt(body.maxChars, 10) || 5000)),
      ratePerMinute: Math.max(1, Math.min(300, parseInt(body.ratePerMinute, 10) || 30)),
    };
    await auth.saveSettings(next);
    await auth.logEvent('admin_settings_saved', {});
    const envBlock = [
      `GF_SITE_TITLE=${next.siteTitle}`,
      `GF_MAX_CHARS=${next.maxChars}`,
      `GF_RATE_PER_MINUTE=${next.ratePerMinute}`,
      `GF_MAINTENANCE=${next.maintenance ? '1' : '0'}`,
    ].join('\n');
    return res.status(200).json({ ok: true, envBlock });
  }
  if (action === 'add_custom_api') {
    const r = await auth.addCustomApi({ name: body.name, url: body.url, key: body.key, model: body.model });
    if (r.ok) await auth.logEvent('admin_custom_api_added', {});
    return res.status(r.ok ? 200 : 422).json(r);
  }
  if (action === 'remove_custom_api') {
    const r = await auth.removeCustomApi(body.index);
    if (r.ok) await auth.logEvent('admin_custom_api_removed', {});
    return res.status(r.ok ? 200 : 422).json(r);
  }

  if (action === 'update_custom_api_model') {
    const r = await auth.updateCustomApiModel(body.index, body.model);
    if (r.ok) await auth.logEvent('admin_custom_api_model_changed', { model: r.model });
    return res.status(r.ok ? 200 : 422).json(r);
  }
  if (action === 'test_custom_api') {
    const apis = await auth.getCustomApis();
    const api = apis[parseInt(body.index, 10)];
    if (!api) return res.status(404).json({ ok: false, error: 'API not found. Refresh the panel.' });
    const result = await testCustomApi(api);
    await auth.logEvent('admin_api_test', { name: api.name, ok: result.ok, category: result.category });
    return res.status(200).json({ ok: true, result });
  }
  if (action === 'test_custom_api_model') {
    const apis = await auth.getCustomApis();
    const api = apis[parseInt(body.index, 10)];
    if (!api) return res.status(404).json({ ok: false, error: 'API not found. Refresh the panel.' });
    const result = await testCustomApi({ ...api, model: String(body.model || api.model) });
    return res.status(200).json({ ok: true, result });
  }
  if (action === 'test_api_values') {
    const result = await testCustomApi({ url: body.url, key: body.key, model: body.model });
    return res.status(200).json({ ok: true, result });
  }
  if (action === 'test_engine') {
    const s = await auth.settings();
    const sample = 'i has a apple and she dont know about it, salamat sa tulong mo';
    let r; try { r = await fixGrammar(sample, s); } catch (e) { return res.status(200).json({ ok: false, error: e.message }); }
    return res.status(200).json({ ok: true, sample, corrected: r.corrected, engine: r.engine, corrections: r.corrections.length });
  }
  if (action === 'change_password') {
    if (!(await auth.verifyPasswordAsync(String(body.current || '')))) {
      return res.status(401).json({ ok: false, error: 'Current password is incorrect.' });
    }
    const next = String(body.next || '');
    if (next.length < 10) return res.status(422).json({ ok: false, error: 'New password must be at least 10 characters.' });
    if (next !== String(body.confirm || '')) return res.status(422).json({ ok: false, error: 'New passwords do not match.' });
    const passHash = auth.hashPassword(next);
    await store.set('gf:passhash', passHash);
    await auth.logEvent('admin_password_changed', {});
    return res.status(200).json({ ok: true, passHash });
  }
  if (action === 'regen_secret') {
    const secretKey = crypto.randomBytes(24).toString('base64url');
    const secretHash = auth.sha256(secretKey);
    await store.set('gf:secrethash', secretHash);
    await auth.logEvent('admin_secret_regenerated', {});
    return res.status(200).json({ ok: true, secretKey, secretHash });
  }
  if (action === 'clear_logs') {
    await store.set('gf:logs', []);
    return res.status(200).json({ ok: true });
  }
  return res.status(400).json({ ok: false, error: 'Unknown action.' });
};
