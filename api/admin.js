'use strict';
/**
 * Hidden admin. Without the secret key (?k=...) or a valid admin session,
 * every route here returns a plain 404 — like the page does not exist.
 */
const crypto = require('crypto');
const auth = require('../lib/auth');
const store = require('../lib/store');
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
button,.btn{background:#3f3f46;color:#fff;border:none;border-radius:11px;padding:12px 18px;font-size:15px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-block}
.btn.secondary,button.secondary{background:#f0ede8;color:#1a1a1a}button.danger{background:#52525b}
.flash{border-radius:11px;padding:12px 14px;font-size:14px;margin-bottom:14px;display:none}.flash.ok{background:rgba(127,127,127,.16);color:inherit}.flash.err{background:rgba(127,127,127,.28);color:inherit}
.secret{background:#1a1a1a;color:#e4e4e7;border-radius:11px;padding:12px 14px;font-family:ui-monospace,Menlo,monospace;font-size:13px;word-break:break-all;margin-top:10px;white-space:pre-wrap}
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
input{color:inherit}input:focus{outline:2px solid #71717a;outline-offset:1px;border-color:transparent}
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
.pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(127,127,127,.18);color:inherit}
.pill.warn{background:rgba(127,127,127,.32);color:inherit}
.apibar{height:8px;border-radius:4px;background:rgba(127,127,127,.18);margin:4px 0 10px;overflow:hidden}
.apibar i{display:block;height:100%;border-radius:4px;background:rgba(127,127,127,.6)}
.drawer a{border-left:3px solid transparent}.drawer a:hover{border-left-color:#71717a}
@media (min-width:1024px){.drawer{transform:none;box-shadow:none;border-right:1px solid rgba(127,127,127,.16);width:264px}
.wrap{margin-left:284px;max-width:1000px}.burger{display:none}.scrim{display:none}}
@media (prefers-color-scheme:dark){.pill{background:rgba(255,255,255,.12)}.pill.warn{background:rgba(255,255,255,.24)}}
/* v7.8 clean containers: every button/action in its own box */
.btnbox{display:flex;gap:10px;flex-wrap:wrap;align-items:center;background:rgba(127,127,127,.08);border:1px solid rgba(127,127,127,.14);border-radius:14px;padding:12px;margin-top:14px}
.btnbox button,.btnbox .btn{flex:1;min-width:150px;text-align:center}
.keybox{border:1px solid rgba(127,127,127,.16);border-radius:16px;padding:16px;margin-bottom:12px}
.keybox h3{margin:0;font-size:15px}.keybox .free{font-size:12px;opacity:.65;margin:2px 0 10px}
.keybox .addrow{display:flex;gap:8px}.keybox .addrow input{flex:1;min-width:0}.keybox .addrow button{flex:none}
.chip{display:inline-flex;align-items:center;gap:8px;background:rgba(127,127,127,.14);border-radius:999px;padding:5px 6px 5px 12px;font-family:ui-monospace,Menlo,monospace;font-size:12px;margin:0 6px 8px 0}
.chip button{padding:2px 9px;font-size:12px;border-radius:999px;background:#52525b}
.getkey{font-size:13px;font-weight:600;color:inherit;text-decoration:none}
/* v7.9: one section at a time + solid sticky header (no overlap) */
.section{display:none}.section.active{display:block;animation:fadeIn .25s ease}
@keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
header{background:#faf8f5;margin:0 -20px 16px;padding:14px 20px;border-bottom:1px solid rgba(127,127,127,.16)}
.drawer a.active{background:rgba(127,127,127,.22);border-left-color:#71717a}
@media (prefers-color-scheme:dark){header{background:#313338}}
/* v7.11 compact header, neutral menu containers, pixel-style dashboard */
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
.statusline{font-size:13px;opacity:.8;margin:6px 0 0;line-height:1.55;word-break:break-word}
details.editbox{margin-top:12px;border-top:1px solid rgba(127,127,127,.18);padding-top:10px}
details.editbox summary{cursor:pointer;font-size:14px;font-weight:600;padding:6px 0}
.testresults{margin-top:12px;display:none}.testresults .apirow{align-items:flex-start}
.testresults small{display:block;opacity:.7;margin-top:2px;word-break:break-word}
/* v7.19 pixel-style containers/buttons, neutral gray only */
.card,.login-card,.keybox,.btnbox,.apicount,.emptybox{border:2px solid rgba(127,127,127,.45);border-radius:4px;box-shadow:5px 5px 0 rgba(127,127,127,.35)}
button,.btn,.burger{border:2px solid rgba(127,127,127,.55);border-radius:4px;box-shadow:3px 3px 0 rgba(127,127,127,.45);font-family:ui-monospace,Menlo,monospace;letter-spacing:.2px}
button:active,.btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 rgba(127,127,127,.45)}
.drawer a{border:2px solid rgba(127,127,127,.4);border-radius:4px;box-shadow:3px 3px 0 rgba(127,127,127,.3)}
.stat{border:2px solid rgba(127,127,127,.4);border-radius:4px;box-shadow:4px 4px 0 rgba(127,127,127,.35)}
.stat b,.apicount b{font-family:ui-monospace,Menlo,monospace}
.pill,.chip{border:2px solid rgba(127,127,127,.4);border-radius:3px;box-shadow:2px 2px 0 rgba(127,127,127,.3);font-family:ui-monospace,Menlo,monospace}
input[type=text],input[type=url],input[type=number],input[type=password]{border:2px solid rgba(127,127,127,.4);border-radius:4px;box-shadow:inset 2px 2px 0 rgba(127,127,127,.15)}
.flash,.secret,pre,.testout{border:2px solid rgba(127,127,127,.4);border-radius:4px}
.logo-tile{border-radius:4px}
*{overflow-wrap:break-word}
.apirow{gap:8px}.apirow>*{min-width:0}
@media (max-width:430px){body{padding:12px}.card{padding:14px}.grid{grid-template-columns:repeat(auto-fit,minmax(128px,1fr))}button,.btn{padding:10px 12px;font-size:14px}}
`;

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
  const apiStatus = await auth.getApiStatus();
  const successRate = st.total ? Math.round(((st.total - st.errors) / st.total) * 100) : 100;
  const chk = (v) => (v ? 'checked' : '');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><link rel="icon" type="image/png" href="/logo.png"><title>Admin — ${esc(s.siteTitle)}</title><style>${CSS}</style></head><body><div class="wrap">
<div class="scrim" id="scrim"></div>
<nav class="drawer" id="drawer" aria-label="Admin tools">
<h2><span class="grad">AyosGram</span> Admin</h2><div class="sub">All tools · v7.19</div>
<a href="#dashboard">Dashboard<small>Fixes, errors, last engine</small></a>
<a href="#visitors">Visitor tracking<small>Visits and unique visitors</small></a>
<a href="#apiusage">API usage<small>Which API handled each fix</small></a>
<a href="#apikeys">API keys<small>Add multiple keys, auto-rotation</small></a>
<a href="#settings">Site settings<small>Title, limits, maintenance mode</small></a>
<a href="#security">Security<small>Password and secret admin URL</small></a>
<a href="#logs">Activity log<small>Recent events</small></a>
<a href="/" target="_blank" rel="noopener">View site<small>Open AyosGram</small></a>
</nav>
<header><div style="display:flex;align-items:center;gap:12px"><button type="button" class="burger" id="burgerBtn" aria-label="Open admin menu"><span></span><span></span><span></span></button><h1><span class="grad">${esc(s.siteTitle)}</span> Admin</h1></div>
<div><a class="btn secondary" href="/" target="_blank" rel="noopener">View site</a>
<button class="secondary" id="logoutBtn" type="button">Sign out</button></div></header>
<div class="flash" id="flash"></div>

<div class="card section" id="dashboard"><h2>Dashboard</h2>
<div class="grid">
<div class="stat"><b>${st.total.toLocaleString()}</b><span>Total fixes</span></div>
<div class="stat"><b>${st.today.toLocaleString()}</b><span>Fixes today</span></div>
<div class="stat"><b>${st.errors.toLocaleString()}</b><span>Errors</span></div>
<div class="stat"><b style="font-size:15px;padding-top:6px">${esc(st.lastEngine || '—')}</b><span>Last engine used</span></div>
<div class="stat"><b>${customApis.length}</b><span>APIs added</span></div>
<div class="stat"><b>${successRate}%</b><span>Fix success rate</span></div>
</div>
<p class="hint" style="margin-top:12px">Last winning API/model: <b>${esc(st.lastProvider || '—')}</b>. If a model dies or an API errors, AyosGram automatically switches to the next model, then the next API entry, until one works.</p>
<p class="hint" style="margin-top:12px">Storage: ${persistent ? '<span class="pill">Persistent · Upstash Redis connected</span>' : '<span class="pill warn">Per-instance memory</span> Settings apply immediately; connect free Upstash Redis in Vercel Storage for permanent counts and settings.'} Site status: ${s.maintenance ? '<span class="pill warn">Maintenance mode ON</span>' : '<span class="pill">Live</span>'}</p>
<div class="btnbox"><button type="button" class="secondary" id="testBtn">Test grammar engine</button></div>
<div class="testout" id="testOut"></div>
</div>


<div class="card section" id="visitors"><h2>Visitor tracking</h2>
<div class="grid">
<div class="stat"><b>${(st.visits||0).toLocaleString()}</b><span>Total visits</span></div>
<div class="stat"><b>${(st.visitsToday||0).toLocaleString()}</b><span>Visits today</span></div>
<div class="stat"><b>${(st.uniqueToday||[]).length.toLocaleString()}</b><span>Unique visitors today</span></div>
<div class="stat"><b>${st.today.toLocaleString()}</b><span>Fixes today</span></div>
</div>
<p class="hint" style="margin-top:12px">A visit is counted each time the site loads. Unique visitors are counted by a hashed IP per day — no personal data is stored. Counts persist permanently once Upstash Redis is connected.</p>
</div>

<div class="card section" id="apiusage"><h2>API usage</h2>
${Object.keys(st.providers||{}).length ? (() => { const rows = Object.entries(st.providers).sort((a,b)=>b[1]-a[1]); const max = rows[0][1] || 1; return rows.map(([name,count]) => `<div class="apirow"><span>${esc(name)}</span><b>${count.toLocaleString()} fix(es)</b></div><div class="apibar"><i style="width:${Math.max(4, Math.round(count/max*100))}%"></i></div>`).join(''); })() : '<p class="hint">No fixes recorded yet with provider tracking. Counts start from v7.1.</p>'}
<p class="hint" style="margin-top:12px">Last API used: <b>${esc(st.lastProvider || '—')}</b></p>
</div>

<div class="card section" id="apikeys"><h2>API keys</h2>
<p class="hint">Add your own API: <b>URL + key + model</b>. Any OpenAI-compatible endpoint works. Add many different entries; if one model/API dies or errors, AyosGram automatically switches to an alternate model, then to the next entry, until one works. Keys stay on the server, shown masked.${persistent ? '' : ' <b>Note:</b> connect free Upstash Redis so APIs survive redeploys.'}</p>
<div class="apicount"><b>${customApis.length}</b><span>${customApis.length ? 'API(s) added mo — active lahat, nasa listahan sa baba' : 'Wala ka pang API na nilalagay'}</span></div>
<div class="keybox">
<h3>Add API</h3>
<label for="apiName">Name (optional)</label><input id="apiName" type="text" placeholder="e.g. My Gemini" maxlength="40">
<label for="apiUrl">API URL</label><input id="apiUrl" type="url" placeholder="https://api.example.com/v1/chat/completions" autocomplete="off">
<label for="apiKey">API key</label><input id="apiKey" type="password" placeholder="Paste API key" autocomplete="off">
<label for="apiModel">Model</label><input id="apiModel" type="text" placeholder="e.g. gemini-3.5-flash-lite" autocomplete="off">
<div class="btnbox"><button type="button" id="addCustomApi">Add API</button></div>
</div>
${customApis.length ? '<div class="btnbox"><button type="button" class="secondary" id="testAllBtn">Test all APIs</button></div><div class="testresults" id="testAllOut"></div>' : ''}
${customApis.length ? customApis.map((a, i) => {
  const stt = apiStatus[auth.apiStatusKey(a)];
  const statusHtml = stt
    ? (stt.ok
        ? '<span class="pill">Working</span> Last OK: ' + esc(stt.at.replace('T', ' ').slice(0, 16)) + ' UTC' + (stt.modelUsed ? ' · Model used: <b>' + esc(stt.modelUsed) + '</b>' : '') + ' · ' + (stt.okCount || 0) + ' ok / ' + (stt.failCount || 0) + ' fail'
        : '<span class="pill warn">Dead / error</span> Last fail: ' + esc(stt.at.replace('T', ' ').slice(0, 16)) + ' UTC · ' + (stt.okCount || 0) + ' ok / ' + (stt.failCount || 0) + ' fail' + (stt.error ? '<br>' + esc(stt.error) : ''))
    : '<span class="pill warn">Not tested yet</span> Pindutin ang Test para ma-check.';
  return `
<div class="keybox">
<h3>${i + 1}. ${esc(a.name)}</h3>
<p class="free">${esc(a.url)}<br>Model: ${esc(a.model)} · Key: ••••${esc(a.key.slice(-4))}</p>
<p class="statusline">${statusHtml}</p>
<div class="btnbox"><button type="button" class="secondary testApi" data-index="${i}">Test this API</button><button type="button" class="danger delCustomApi" data-index="${i}">Remove</button></div>
<div class="testout" id="testOut${i}"></div>
<details class="editbox"><summary>Edit this API (URL / key / model)</summary>
<label>Name</label><input type="text" class="editName" data-index="${i}" value="${esc(a.name)}" maxlength="40">
<label>API URL</label><input type="url" class="editUrl" data-index="${i}" value="${esc(a.url)}" autocomplete="off">
<label>API key (blank = keep current ••••${esc(a.key.slice(-4))})</label><input type="password" class="editKey" data-index="${i}" placeholder="Blank keeps current key" autocomplete="off">
<label>Model</label><input type="text" class="editModel" data-index="${i}" value="${esc(a.model)}" autocomplete="off">
<div class="btnbox"><button type="button" class="saveEditApi" data-index="${i}">Save changes</button></div>
</details>
</div>`;
}).join('') : '<div class="emptybox"><b>Wala ka pang nilalagay na API</b><p class="hint">0 APIs added. Mag-add ka sa form sa taas, lalabas dito ang listahan ng mga API mo.</p></div>'}
</div>

<form class="card section" id="settings"><h2>Site settings</h2>
<label for="t">Site title</label><input id="t" type="text" value="${esc(s.siteTitle)}" maxlength="60">
<label for="m">Max characters per fix</label><input id="m" type="number" value="${s.maxChars}" min="100" max="20000">
<label for="r">Rate limit (fixes per minute, per visitor)</label><input id="r" type="number" value="${s.ratePerMinute}" min="1" max="300">
<label class="check"><input type="checkbox" id="maint" ${chk(s.maintenance)}><span>Maintenance mode <small>Visitors see a maintenance notice; the fixer is paused.</small></span></label>
<div class="btnbox"><button type="submit">Save settings</button></div>
<div class="secret" id="envBlock" style="display:none"></div>
</form>

<div class="card section" id="security"><h2>Security</h2>
<p class="hint">This panel is hidden: <b>/admin</b> returns “404 Not Found” unless your secret key is in the URL. Keep that URL private. Sessions expire after 8 hours; 5 failed logins lock the panel for 15 minutes.</p>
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

<div class="card section" id="logs"><h2>Recent activity log</h2>
<p class="hint">Submitted text is never stored. Only counts and engine names are logged.</p>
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
document.getElementById('logoutBtn').addEventListener('click', async () => { await post({ action: 'logout' }); location.href = '/'; });
document.getElementById('testBtn').addEventListener('click', async () => {
  const d = await post({ action: 'test_engine' });
  const box = document.getElementById('testOut');
  if (d.ok) { box.innerHTML = '<b>Input:</b> ' + d.sample + '<br><b>Output:</b> ' + d.corrected + '<br><small>Engine: ' + d.engine + ' · ' + d.corrections + ' correction(s)</small>'; box.style.display = 'block'; }
  else flash(d.error || 'Test failed.', false);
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
document.querySelectorAll('.delCustomApi').forEach((btn) => btn.addEventListener('click', async () => {
  if (!confirm('Remove this API?')) return;
  const d = await post({ action: 'remove_custom_api', index: btn.dataset.index });
  if (d.ok) { flash('API removed. Reloading…', true); setTimeout(() => location.reload(), 700); }
  else flash(d.error || 'Could not remove API.', false);
}));
function escHtml(x) { return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
document.querySelectorAll('.testApi').forEach((btn) => btn.addEventListener('click', async () => {
  const i = btn.dataset.index;
  const box = document.getElementById('testOut' + i);
  box.textContent = 'Testing…'; box.style.display = 'block';
  const d = await post({ action: 'test_api', index: i });
  if (d.result && d.result.ok) {
    box.innerHTML = '<b>Working</b> · Model used: <b>' + escHtml(d.result.modelUsed) + '</b>' + (d.result.switched ? ' (auto-switched from dead model)' : '') + ' · ' + d.result.ms + 'ms<br><small>' + escHtml(d.result.corrected) + '</small>';
  } else {
    box.innerHTML = '<b>Dead / error</b> · Tried: ' + escHtml((d.result && d.result.tried || []).join(', ')) + '<br><small>' + escHtml((d.result && d.result.error) || d.error || 'Test failed.') + '</small>';
  }
}));
const testAllBtn = document.getElementById('testAllBtn');
if (testAllBtn) testAllBtn.addEventListener('click', async () => {
  const out = document.getElementById('testAllOut');
  out.innerHTML = '<p class="hint">Testing all APIs…</p>'; out.style.display = 'block';
  const d = await post({ action: 'test_all_apis' });
  if (!d.ok) { out.innerHTML = '<p class="hint">' + escHtml(d.error || 'Test failed.') + '</p>'; return; }
  out.innerHTML = d.results.map((r) => '<div class="apirow"><span><b>' + escHtml(r.name) + '</b><small>' +
    (r.ok ? 'Working · model used: ' + escHtml(r.modelUsed) + (r.switched ? ' (auto-switched)' : '') + ' · ' + r.ms + 'ms'
          : 'Dead / error · tried: ' + escHtml((r.tried || []).join(', ')) + '<br>' + escHtml(r.error || '')) +
    '</small></span><span class="pill' + (r.ok ? '' : ' warn') + '">' + (r.ok ? 'OK' : 'FAIL') + '</span></div>').join('');
});
document.querySelectorAll('.saveEditApi').forEach((btn) => btn.addEventListener('click', async () => {
  const i = btn.dataset.index;
  const pick = (cls) => document.querySelector('.' + cls + '[data-index="' + i + '"]').value;
  const d = await post({ action: 'update_custom_api', index: i,
    name: pick('editName'), url: pick('editUrl'), key: pick('editKey'), model: pick('editModel') });
  if (d.ok) { flash('API updated. Reloading…', true); setTimeout(() => location.reload(), 700); }
  else flash(d.error || 'Could not update API.', false);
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
  if (action === 'update_custom_api') {
    const r = await auth.updateCustomApi(body.index, { name: body.name, url: body.url, key: body.key, model: body.model });
    if (r.ok) await auth.logEvent('admin_custom_api_updated', {});
    return res.status(r.ok ? 200 : 422).json(r);
  }
  if (action === 'test_api') {
    const apis = await auth.getCustomApis();
    const i = parseInt(body.index, 10);
    if (!(i >= 0 && i < apis.length)) return res.status(422).json({ ok: false, error: 'API not found.' });
    const result = await testCustomApi(apis[i]);
    await auth.logEvent('admin_api_tested', { ok: result.ok ? '1' : '0' });
    return res.status(200).json({ ok: true, result });
  }
  if (action === 'test_all_apis') {
    const apis = await auth.getCustomApis();
    if (!apis.length) return res.status(422).json({ ok: false, error: 'No APIs added yet.' });
    const results = await Promise.all(apis.map(async (api) => ({ name: api.name, ...(await testCustomApi(api)) })));
    await auth.logEvent('admin_all_apis_tested', { count: results.length });
    return res.status(200).json({ ok: true, results });
  }
  if (action === 'test_engine') {
    const s = await auth.settings();
    const sample = 'i has a apple and she dont know about it, salamat sa tulong mo';
    let r; try { r = await fixGrammar(sample, s); } catch (e) { return res.status(200).json({ ok: false, error: 'Test failed: ' + e.message }); }
    return res.status(200).json({ ok: true, sample, corrected: r.corrected, engine: r.engine, provider: r.provider, modelUsed: r.modelUsed || '', corrections: r.corrections.length });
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
