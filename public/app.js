(function () {
  var inputText = document.getElementById('inputText');
  var fixBtn = document.getElementById('fixBtn');
  var clearBtn = document.getElementById('clearBtn');
  var outputBox = document.getElementById('outputBox');
  var copyBtn = document.getElementById('copyBtn');
  var downloadBtn = document.getElementById('downloadBtn');
  var statusEl = document.getElementById('status');
  var charCount = document.getElementById('charCount');
  var engineLabel = document.getElementById('engineLabel');
  var langName = document.getElementById('langName');
  var fixLabel = document.getElementById('fixLabel');
  var copyLabel = document.getElementById('copyLabel');
  function setLang(name) {
    if (name) { langName.textContent = name; engineLabel.hidden = false; }
    else { langName.textContent = ''; engineLabel.hidden = true; }
  }
  var correctionsBox = document.getElementById('correctionsBox');
  var correctionsList = document.getElementById('correctionsList');
  var correctionsSummary = document.getElementById('correctionsSummary');
  var csrf = '';
  var maxChars = 5000;
  var isWaiting = false;
  var lastCorrected = '';

  var lastInputValue = '';
  inputText.addEventListener('input', function () {
    if (inputText.value !== lastInputValue) {
      lastInputValue = inputText.value;
      if (lastCorrected) {
        outputBox.classList.add('empty');
        outputBox.textContent = 'Fixed text will appear here.';
        correctionsBox.hidden = true;
        setLang('');
        copyBtn.style.display = 'none';
        downloadBtn.style.display = 'none';
        lastCorrected = '';
        statusEl.textContent = '';
      }
    }
    updateButtonState();
  });

  function updateButtonState() {
    fixBtn.disabled = !(inputText.value.trim().length > 0) || isWaiting;
    charCount.textContent = inputText.value.length.toLocaleString() + ' / ' + maxChars.toLocaleString();
    var wc = document.getElementById('wordCount');
    if (wc) { var words = inputText.value.trim() ? inputText.value.trim().split(/\s+/).length : 0; wc.textContent = words.toLocaleString() + (words === 1 ? ' word' : ' words'); }
  }
  function autoGrow() {
    inputText.style.height = 'auto';
    inputText.style.height = Math.min(inputText.scrollHeight, 220) + 'px';
  }
  var rafId=0; inputText.addEventListener('input', function () { if(rafId) return; rafId=requestAnimationFrame(function(){rafId=0; autoGrow(); updateButtonState();}); });
  document.querySelectorAll('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      inputText.value = chip.getAttribute('data-sample') || '';
      inputText.dispatchEvent(new Event('input'));
      autoGrow(); updateButtonState(); inputText.focus();
    });
  });

  async function init() {
    try {
      var cfgRes = await fetch('/api/config');
      var cfg = await cfgRes.json();
      if (cfg && cfg.ok) {
        document.getElementById('siteTitle').textContent = cfg.siteTitle;
        document.title = cfg.siteTitle + ' — Free Grammar Checker for All Languages';
        maxChars = cfg.maxChars || 5000;
        inputText.setAttribute('maxlength', String(maxChars));
        if (cfg.maintenance) {
          document.getElementById('maintenanceCard').hidden = false;
          document.getElementById('fixerArea').hidden = true;
          fixBtn.disabled = true;
        }
      }
    } catch (e) { /* defaults in HTML still work */ }
    try {
      var csrfRes = await fetch('/api/csrf');
      var csrfData = await csrfRes.json();
      csrf = csrfData.csrf || '';
    } catch (e) { /* fix will surface a friendly error */ }
    updateButtonState();
  }

  function showCorrections(list) {
    correctionsList.innerHTML = '';
    if (!list || !list.length) { correctionsBox.hidden = true; return; }
    correctionsSummary.textContent = 'Corrections (' + list.length + ')';
    list.forEach(function (c) {
      var li = document.createElement('li');
      if (c.type) {
        var chip = document.createElement('span');
        chip.className = 'corr-chip chip-' + c.type.toLowerCase();
        chip.textContent = c.type;
        li.appendChild(chip);
      }
      var oldS = document.createElement('span'); oldS.className = 'old'; oldS.textContent = c.original;
      var newS = document.createElement('span'); newS.className = 'new'; newS.textContent = c.replacement;
      li.appendChild(oldS); li.appendChild(document.createTextNode(' → ')); li.appendChild(newS);
      if (c.message) { var why = document.createElement('span'); why.className = 'why'; why.textContent = c.message; li.appendChild(why); }
      correctionsList.appendChild(li);
    });
    correctionsBox.hidden = false;
  }

  async function fixGrammar() {
    var text = inputText.value.trim();
    if (!text || isWaiting) return;
    isWaiting = true;
    fixBtn.disabled = true;
    fixLabel.textContent = 'Fixing…';
    statusEl.textContent = 'Checking…';
    outputBox.classList.add('empty');
    outputBox.textContent = 'Please wait…';
    copyBtn.style.display = 'none';
    downloadBtn.style.display = 'none';
    correctionsBox.hidden = true;
    setLang('');
    try {
      if (!csrf) { var r0 = await fetch('/api/csrf'); csrf = (await r0.json()).csrf || ''; }
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 55000);
      var res = await fetch('/api/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify({ text: text }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      var data = await res.json().catch(function () { return null; });
      if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || ('Request failed (' + res.status + ').'));
      lastCorrected = data.corrected || '';
      outputBox.classList.remove('empty');
      outputBox.textContent = lastCorrected;
      outputBox.classList.remove('fresh');
      void outputBox.offsetWidth;
      outputBox.classList.add('fresh');
      copyBtn.style.display = 'inline-flex';
      downloadBtn.style.display = 'inline-flex';
      setLang(data.langName || '');
      showCorrections(data.corrections || []);
      saveHistory(text, lastCorrected);
      statusEl.textContent = data.changed ? 'Done' : 'Already correct';
    } catch (err) {
      outputBox.classList.remove('empty');
      outputBox.textContent = 'Error: ' + (err.message || 'Request failed.');
      statusEl.textContent = 'Failed. Please try again.';
    } finally {
      isWaiting = false;
      fixLabel.textContent = 'Fix Grammar';
      updateButtonState();
    }
  }

  function clearAll() {
    inputText.value = '';
    inputText.style.height = 'auto';
    outputBox.textContent = 'Fixed text will appear here.';
    outputBox.classList.add('empty');
    copyBtn.style.display = 'none';
    downloadBtn.style.display = 'none';
    correctionsBox.hidden = true;
    setLang('');
    statusEl.textContent = '';
    lastCorrected = '';
    updateButtonState();
    inputText.focus();
  }

  async function copyOutput() {
    if (!lastCorrected) return;
    try { await navigator.clipboard.writeText(lastCorrected); copyLabel.textContent = 'Copied'; }
    catch (e) { copyLabel.textContent = 'Copy failed'; }
    setTimeout(function () { copyLabel.textContent = 'Copy'; }, 1500);
  }
  function downloadOutput() {
    if (!lastCorrected) return;
    var blob = new Blob([lastCorrected], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'grammar-fixed.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  fixBtn.addEventListener('click', fixGrammar);
  clearBtn.addEventListener('click', clearAll);
  copyBtn.addEventListener('click', copyOutput);
  downloadBtn.addEventListener('click', downloadOutput);
  inputText.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); fixGrammar(); }
  });
  function saveHistory(input, corrected) {
    try {
      var items = [];
      try { items = JSON.parse(localStorage.getItem('ayosgram-history') || '[]'); } catch (e) { items = []; }
      items = items.filter(function (h) { return h.input !== input; });
      items.unshift({ input: input, corrected: corrected, at: Date.now() });
      localStorage.setItem('ayosgram-history', JSON.stringify(items.slice(0, 30)));
      if (window.AyosSync) window.AyosSync.push(items[0]);
    } catch (e) {}
  }
  init();
})();

/* ---------- Logo button, full-screen settings, appearance ---------- */
(function () {
  var profileBtn = document.getElementById('profileBtn');
  var page = document.getElementById('settingsPage');
  var statusEl = document.getElementById('status');

  var closeTimer = null;
  function openSettings() {
    clearTimeout(closeTimer);
    page.classList.remove('closing');
    page.hidden = false;
    profileBtn.setAttribute('aria-expanded', 'true');
    page.scrollTop = 0;
    document.getElementById('settingsClose').focus({ preventScroll: true });
  }
  function closeSettings() {
    if (page.hidden || page.classList.contains('closing')) return;
    profileBtn.setAttribute('aria-expanded', 'false');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { page.hidden = true; profileBtn.focus({ preventScroll: true }); return; }
    page.classList.add('closing');
    closeTimer = setTimeout(function () {
      page.hidden = true;
      page.classList.remove('closing');
      profileBtn.focus({ preventScroll: true });
    }, 220);
  }
  profileBtn.addEventListener('click', openSettings);
  document.getElementById('settingsClose').addEventListener('click', closeSettings);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !page.hidden) closeSettings(); });

  /* Appearance: Auto follows the system, Light/Dark override */
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(pref) {
    var dark = pref === 'dark' || (pref === 'auto' && mq.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.querySelectorAll('#themeSegmented button').forEach(function (b) {
      var active = b.getAttribute('data-theme-choice') === pref;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
  function currentPref() {
    try { return localStorage.getItem('gf-theme') || 'auto'; } catch (e) { return 'auto'; }
  }
  document.querySelectorAll('#themeSegmented button').forEach(function (b) {
    b.addEventListener('click', function () {
      var pref = b.getAttribute('data-theme-choice');
      try { localStorage.setItem('gf-theme', pref); } catch (e) {}
      applyTheme(pref);
    });
  });
  if (mq.addEventListener) mq.addEventListener('change', function () { applyTheme(currentPref()); });
  applyTheme(currentPref());

  /* Changelog (rendered inside the settings page) */
  var CHANGELOG = [
    ['v7.27', 'December 28, 2026', ['History sync: hindi mawawala ang history kahit lumipat ka ng browser, gamit ang sync code', 'Mas compact ang GitHub container sa Settings at bumalik ang Share sa About', 'Mas maayos ang admin panel at user tracking']],
    ['v7.24', 'December 28, 2026', ['Mas maayos at pormal na ang Changelog, mahahalagang pagbabago lang sa platform ang ipinapakita', 'Pantay na ang Yes at No buttons sa History confirmation', 'Makikita na sa Settings ang GitHub Open Source ng AyosGram', 'Mas mabilis, mas smooth, at mas magaan gamitin ang buong website']],
    ['v7.23', 'December 28, 2026', ['Binalik ang pamilyar at normal na AyosGram experience', 'Mas mabilis makita ang pinakabagong version pagkatapos mag-refresh']],
    ['v7.16', 'December 28, 2026', ['Mas accurate at mas mabilis ang grammar correction', 'Mas maayos ang Taglish at iba pang wika, hindi ito isinasalin sa English']],
    ['v7.0', 'December 15, 2026', ['Bagong loading screen gamit ang AyosGram logo', 'Mas malinis na profile at mas smooth na animations', 'History Clear All ay may Are you sure confirmation muna']],
    ['v6.1', 'December 12, 2026', ['Changelog at History buttons sa main screen', 'Paste button at word counter', 'Mas malinaw na corrections list']],
    ['v6.0', 'December 12, 2026', ['Pinapanatili ang Taglish, tono, emojis, at formatting ng message', 'Libre, walang sign-up, at walang API key na kailangan ng user']],
    ['v2.0', 'December 11, 2026', ['Ipinakilala ang AyosGram at ang bagong logo', 'Suportado ang maraming wika, kasama ang English, Taglish, at Spanish']],
    ['v1.0', 'December 11, 2026', ['Unang paglabas ng AyosGram bilang Grammar Fixer']]
  ];
  document.getElementById('changelogModalList').innerHTML = CHANGELOG.map(function (c) {
    return '<div class="cl-item"><span class="cl-ver">' + c[0] + '</span><span class="cl-date">' + c[1] + '</span><ul>' +
      c[2].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
  }).join('');

  function openModal(id) { document.getElementById(id).hidden = false; }
  function closeModal(id) { document.getElementById(id).hidden = true; }
  document.getElementById('changelogBtn').addEventListener('click', function () { openModal('changelogModal'); });
  document.getElementById('changelogClose').addEventListener('click', function () { closeModal('changelogModal'); });
  document.getElementById('changelogModal').addEventListener('click', function (e) { if (e.target === this) closeModal('changelogModal'); });
  document.getElementById('historyBtn').addEventListener('click', function () { renderHistory(); openModal('historyModal'); });
  document.getElementById('historyClose').addEventListener('click', function () { closeModal('historyModal'); });
  document.getElementById('historyModal').addEventListener('click', function (e) { if (e.target === this) closeModal('historyModal'); });
  var confirmTimer = null;
  document.getElementById('historyClear').addEventListener('click', function () {
    var yes = document.getElementById('confirmYes');
    yes.disabled = true;
    yes.textContent = 'Yes (2)';
    openModal('confirmModal');
    var left = 2;
    clearInterval(confirmTimer);
    confirmTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) { clearInterval(confirmTimer); yes.disabled = false; yes.textContent = 'Yes'; }
      else yes.textContent = 'Yes (' + left + ')';
    }, 1000);
  });
  document.getElementById('confirmNo').addEventListener('click', function () {
    clearInterval(confirmTimer);
    closeModal('confirmModal');
  });
  document.getElementById('confirmModal').addEventListener('click', function (e) {
    if (e.target === this) { clearInterval(confirmTimer); closeModal('confirmModal'); }
  });
  document.getElementById('confirmYes').addEventListener('click', function () {
    try { localStorage.removeItem('ayosgram-history'); } catch (e) {}
    if (window.AyosSync) window.AyosSync.clear();
    closeModal('confirmModal');
    renderHistory();
  });
  document.getElementById('pasteBtn').addEventListener('click', async function () {
    try {
      var clip = await navigator.clipboard.readText();
      if (clip) { var box = document.getElementById('inputText'); box.value = clip.slice(0, 5000); box.dispatchEvent(new Event('input')); box.focus(); }
    } catch (e) { statusEl.textContent = 'Paste not allowed — long-press the box to paste.'; }
  });
  function loadHistory() {
    try { return JSON.parse(localStorage.getItem('ayosgram-history') || '[]'); } catch (e) { return []; }
  }
  function renderHistory() {
    var list = document.getElementById('historyList');
    var items = loadHistory();
    document.getElementById('historyClear').hidden = !items.length;
    if (!items.length) { list.innerHTML = '<p class="history-empty">No fixes yet. Your last 30 fixes will appear here, synced across browsers with your code.</p>'; return; }
    list.innerHTML = '';
    items.forEach(function (h) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'history-item';
      var inp = document.createElement('span'); inp.className = 'history-in'; inp.textContent = h.input;
      var out = document.createElement('span'); out.className = 'history-out'; out.textContent = h.corrected;
      btn.appendChild(inp); btn.appendChild(out);
      btn.addEventListener('click', function () {
        var box = document.getElementById('inputText');
        box.value = h.input;
        box.dispatchEvent(new Event('input'));
        closeModal('historyModal');
        box.focus();
      });
      list.appendChild(btn);
    });
  }
  /* ----- Information: device, IP, location (in profile) ----- */
  var infoLoaded = false;
  function deviceInfo() {
    var ua = navigator.userAgent || '';
    var device = 'Unknown device', os = 'Unknown OS', browser = 'Unknown browser';
    if (/iPhone/.test(ua)) device = 'iPhone';
    else if (/iPad/.test(ua)) device = 'iPad';
    else if (/Android/.test(ua)) { var m = ua.match(/Android[^;]*;\s*([^;)]+)/); device = m ? m[1].trim() : 'Android phone'; }
    else if (/Macintosh/.test(ua)) device = 'Mac';
    else if (/Windows/.test(ua)) device = 'Windows PC';
    else if (/Linux/.test(ua)) device = 'Linux';
    var ios = ua.match(/OS (\d+)[_.](\d+)/);
    var andr = ua.match(/Android (\d+(?:\.\d+)?)/);
    if (ios && /iPhone|iPad/.test(ua)) os = 'iOS ' + ios[1] + '.' + ios[2];
    else if (andr) os = 'Android ' + andr[1];
    else if (/Mac OS X (\d+)[_.](\d+)/.test(ua)) { var mm = ua.match(/Mac OS X (\d+)[_.](\d+)/); os = 'macOS ' + mm[1] + '.' + mm[2]; }
    else if (/Windows NT 10/.test(ua)) os = 'Windows 10/11';
    if (/CriOS/.test(ua)) browser = 'Chrome (iOS)';
    else if (/Edg\//.test(ua)) browser = 'Edge';
    else if (/Chrome\//.test(ua)) browser = 'Chrome';
    else if (/Firefox\//.test(ua)) browser = 'Firefox';
    else if (/Safari\//.test(ua)) browser = 'Safari';
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return [
      ['Device', device],
      ['Operating system', os],
      ['Browser', browser],
      ['Screen', window.screen.width + ' × ' + window.screen.height],
      ['Language', navigator.language || '—'],
      ['Timezone', tz || '—']
    ];
  }
  function renderInfo(rows) {
    var list = document.getElementById('infoList');
    list.innerHTML = '';
    rows.forEach(function (r) {
      var row = document.createElement('div'); row.className = 'info-row';
      var k = document.createElement('span'); k.className = 'info-key'; k.textContent = r[0];
      var v = document.createElement('span'); v.className = 'info-val'; v.textContent = r[1];
      row.appendChild(k); row.appendChild(v); list.appendChild(row);
    });
  }
  async function loadInfo() {
    var rows = deviceInfo();
    rows.push(['IP address', 'Loading…'], ['Location', 'Loading…']);
    renderInfo(rows);
    var ip = 'Unavailable', loc = 'Unavailable', isp = '';
    try {
      /* Same-origin on purpose: homepage CSP is connect-src 'self',
         so direct calls to IP-lookup sites are blocked by the browser. */
      var r = await fetch('/api/info');
      var d = await r.json();
      if (d && d.ok) {
        if (d.ip) ip = d.ip;
        if (d.location) loc = d.location;
        isp = d.network || '';
      }
    } catch (e) {}
    rows = deviceInfo();
    rows.push(['IP address', ip], ['Location', loc]);
    if (isp) rows.push(['Network', isp]);
    renderInfo(rows);
  }
  document.getElementById('infoToggle').addEventListener('click', function () {
    var list = document.getElementById('infoList');
    var open = list.hidden;
    list.hidden = !open;
    this.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && !infoLoaded) { infoLoaded = true; loadInfo(); }
  });


  /* ----- History sync across browsers (anonymous sync code) ----- */
  var syncCsrf = '';
  function syncId() {
    var id = '';
    try { id = localStorage.getItem('ayosgram-sync-id') || ''; } catch (e) {}
    if (!id) {
      var m = document.cookie.match(/(?:^|; )ayosgram_sync=([A-Za-z0-9]+)/);
      if (m) id = m[1];
    }
    if (!id || id.length < 24) {
      var bytes = new Uint8Array(18);
      (window.crypto || {}).getRandomValues ? crypto.getRandomValues(bytes) : bytes.forEach(function (_, i) { bytes[i] = Math.floor(Math.random() * 256); });
      id = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }
    try { localStorage.setItem('ayosgram-sync-id', id); } catch (e) {}
    document.cookie = 'ayosgram_sync=' + id + '; Path=/; Max-Age=' + (365 * 24 * 3600) + '; SameSite=Lax';
    return id;
  }
  function formatCode(id) { return id.toUpperCase().replace(/(.{6})/g, '$1-').replace(/-$/, ''); }
  async function syncCall(payload) {
    if (!syncCsrf) { var r = await fetch('/api/csrf'); syncCsrf = (await r.json()).csrf || ''; }
    var res = await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': syncCsrf },
      body: JSON.stringify(payload)
    });
    return res.json();
  }
  function localHistory() {
    try { return JSON.parse(localStorage.getItem('ayosgram-history') || '[]'); } catch (e) { return []; }
  }
  function mergeHistory(serverItems) {
    var seen = {}, merged = [];
    (serverItems || []).concat(localHistory()).forEach(function (h) {
      var k = h.input + '\n' + h.corrected;
      if (!seen[k]) { seen[k] = 1; merged.push(h); }
    });
    merged.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    merged = merged.slice(0, 30);
    try { localStorage.setItem('ayosgram-history', JSON.stringify(merged)); } catch (e) {}
    return merged;
  }
  var syncStatusEl = document.getElementById('syncStatus');
  function setSyncStatus(t) { if (syncStatusEl) syncStatusEl.textContent = t; }
  async function syncPull() {
    try {
      var d = await syncCall({ action: 'merge', id: syncId(), items: localHistory() });
      if (d && d.ok) { mergeHistory(d.items); setSyncStatus(d.persistent ? 'Synced.' : 'Synced on this server.'); }
    } catch (e) { setSyncStatus('Sync unavailable right now.'); }
  }
  window.AyosSync = {
    push: function (item) { if (item) syncCall({ action: 'push', id: syncId(), item: item }).catch(function () {}); },
    clear: function () { syncCall({ action: 'clear', id: syncId() }).catch(function () {}); }
  };
  var syncCodeEl = document.getElementById('syncCode');
  if (syncCodeEl) syncCodeEl.textContent = formatCode(syncId());
  var syncCopyBtn = document.getElementById('syncCopy');
  if (syncCopyBtn) syncCopyBtn.addEventListener('click', function () {
    var code = formatCode(syncId());
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(function () { setSyncStatus('Code copied. Enter it in your other browser.'); });
  });
  var syncUseBtn = document.getElementById('syncUse');
  if (syncUseBtn) syncUseBtn.addEventListener('click', async function () {
    var raw = document.getElementById('syncInput').value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (raw.length < 24) { setSyncStatus('That code looks incomplete.'); return; }
    try { localStorage.setItem('ayosgram-sync-id', raw); } catch (e) {}
    document.cookie = 'ayosgram_sync=' + raw + '; Path=/; Max-Age=' + (365 * 24 * 3600) + '; SameSite=Lax';
    if (syncCodeEl) syncCodeEl.textContent = formatCode(raw);
    await syncPull();
    renderHistory();
    setSyncStatus('History synced to this browser.');
  });
  syncPull();

  document.getElementById('shareBtn').addEventListener('click', function () {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: 'AyosGram', text: 'AyosGram — free grammar checker for all languages. Ayos ang grammar mo in one tap!', url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        statusEl.textContent = 'Link copied — share it anywhere.';
        closeSettings();
      }).catch(function () { statusEl.textContent = url; closeSettings(); });
    } else {
      statusEl.textContent = url;
      closeSettings();
    }
  });
})();

/* v7.0 loading screen: show briefly, fade out smoothly */
(function () {
  var started = Date.now();
  function hide() {
    var el = document.getElementById('loadingScreen');
    if (!el) return;
    var wait = Math.max(0, 900 - (Date.now() - started));
    setTimeout(function () {
      el.classList.add('done');
      setTimeout(function () { el.remove(); }, 500);
    }, wait);
  }
  if (document.readyState === 'complete') hide();
  else window.addEventListener('load', hide);
  setTimeout(hide, 3500);
})();
