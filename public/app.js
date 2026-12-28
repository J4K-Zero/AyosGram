(function () {
  var inputText = document.getElementById('inputText');
  var fixBtn = document.getElementById('fixBtn');
  var clearBtn = document.getElementById('clearBtn');
  var outputBox = document.getElementById('outputBox');
  var copyBtn = document.getElementById('copyBtn');
  var downloadBtn = document.getElementById('downloadBtn');
  var speakBtn = document.getElementById('speakBtn');
  var shareFixedBtn = document.getElementById('shareFixedBtn');
  var undoBar = document.getElementById('undoBar');
  var undoBtn = document.getElementById('undoBtn');
  var undoSnapshot = null, undoTimer = null, lastLang = '';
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
        copyBtn.style.display = 'none'; downloadBtn.style.display = 'none'; speakBtn.style.display = 'none'; shareFixedBtn.style.display = 'none';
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
  inputText.addEventListener('input', function () { autoGrow(); updateButtonState(); });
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
    copyBtn.style.display = 'none'; downloadBtn.style.display = 'none'; speakBtn.style.display = 'none'; shareFixedBtn.style.display = 'none';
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
      copyBtn.style.display = 'inline-flex'; downloadBtn.style.display = 'inline-flex'; speakBtn.style.display = 'inline-flex'; shareFixedBtn.style.display = 'inline-flex';
      lastLang = data.lang || ''; setLang(data.langName || '');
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
    undoSnapshot = { input: inputText.value, corrected: lastCorrected, output: outputBox.textContent };
    inputText.value = '';
    inputText.style.height = 'auto';
    outputBox.textContent = 'Fixed text will appear here.';
    outputBox.classList.add('empty');
    copyBtn.style.display = 'none'; downloadBtn.style.display = 'none'; speakBtn.style.display = 'none'; shareFixedBtn.style.display = 'none';
    correctionsBox.hidden = true;
    setLang('');
    statusEl.textContent = '';
    lastCorrected = '';
    updateButtonState();
    inputText.focus();
    if (undoSnapshot.input || undoSnapshot.corrected) {
      undoBar.hidden = false;
      clearTimeout(undoTimer);
      undoTimer = setTimeout(function () { undoBar.hidden = true; undoSnapshot = null; }, 6000);
    }
  }
  undoBtn.addEventListener('click', function () {
    if (!undoSnapshot) return;
    inputText.value = undoSnapshot.input;
    lastCorrected = undoSnapshot.corrected;
    if (lastCorrected) {
      outputBox.classList.remove('empty');
      outputBox.textContent = lastCorrected;
      copyBtn.style.display = 'inline-flex'; downloadBtn.style.display = 'inline-flex';
      speakBtn.style.display = 'inline-flex'; shareFixedBtn.style.display = 'inline-flex';
    }
    undoBar.hidden = true; undoSnapshot = null;
    autoGrow(); updateButtonState(); inputText.focus();
  });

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

  var LANG_TAG = { en:'en-US', tl:'fil-PH', tgl:'fil-PH', es:'es-ES', fr:'fr-FR', de:'de-DE', id:'id-ID', pt:'pt-BR', it:'it-IT', nl:'nl-NL', tr:'tr-TR', pl:'pl-PL', sv:'sv-SE', da:'da-DK', fi:'fi-FI', cs:'cs-CZ', hu:'hu-HU', ro:'ro-RO', el:'el-GR', uk:'uk-UA', ru:'ru-RU', vi:'vi-VN', zh:'zh-CN', ja:'ja-JP', ko:'ko-KR', ar:'ar-SA', hi:'hi-IN', th:'th-TH', he:'he-IL', bn:'bn-IN', ta:'ta-IN', te:'te-IN', ml:'ml-IN', kn:'kn-IN', gu:'gu-IN', pa:'pa-IN', si:'si-LK', my:'my-MM', km:'km-KH', lo:'lo-LA', ka:'ka-GE', hy:'hy-AM', am:'am-ET', mn:'mn-MN', ms:'ms-MY' };
  speakBtn.addEventListener('click', function () {
    if (!lastCorrected || !window.speechSynthesis) { statusEl.textContent = 'Speak is not supported on this device.'; return; }
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); document.getElementById('speakLabel').textContent = 'Speak'; return; }
    var u = new SpeechSynthesisUtterance(lastCorrected);
    u.lang = LANG_TAG[lastLang] || 'en-US';
    u.onend = u.onerror = function () { document.getElementById('speakLabel').textContent = 'Speak'; };
    document.getElementById('speakLabel').textContent = 'Stop';
    speechSynthesis.speak(u);
  });
  shareFixedBtn.addEventListener('click', function () {
    if (!lastCorrected) return;
    if (navigator.share) navigator.share({ title: 'AyosGram', text: lastCorrected }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(lastCorrected).then(function () { statusEl.textContent = 'Copied — share it anywhere.'; }).catch(function () {});
  });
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
      items.unshift({ input: input, corrected: corrected, at: Date.now(), fav: false });
      var favs = items.filter(function (h) { return h.fav; });
      var rest = items.filter(function (h) { return !h.fav; }).slice(0, 10);
      localStorage.setItem('ayosgram-history', JSON.stringify(favs.concat(rest).slice(0, 30)));
    } catch (e) {}
  }
  init();
})();

/* ---------- Logo button, full-screen settings, appearance ---------- */
(function () {
  var profileBtn = document.getElementById('profileBtn');
  var page = document.getElementById('settingsPage');
  var statusEl = document.getElementById('status');

  var lastToggleAt = 0;
  function openSettings() {
    var now = Date.now();
    if (now - lastToggleAt < 350) return;
    lastToggleAt = now;
    page.hidden = false;
    profileBtn.setAttribute('aria-expanded', 'true');
    page.scrollTop = 0;
  }
  function closeSettings() {
    var now = Date.now();
    if (now - lastToggleAt < 350) return;
    lastToggleAt = now;
    page.hidden = true;
    profileBtn.setAttribute('aria-expanded', 'false');
  }
  profileBtn.addEventListener('click', openSettings);
  profileBtn.addEventListener('touchend', function (e) { e.preventDefault(); openSettings(); }, { passive: false });
  document.getElementById('settingsClose').addEventListener('click', closeSettings);
  document.getElementById('settingsClose').addEventListener('touchend', function (e) { e.preventDefault(); closeSettings(); }, { passive: false });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSettings(); });

  /* Appearance: Auto follows the system, Light/Dark override */
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(pref) {
    var dark = pref === 'dark' || (pref === 'auto' && mq.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.querySelectorAll('#themeSegmented button').forEach(function (b) {
      var active = b.getAttribute('data-theme-choice') === pref;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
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
    ['v7.20', 'Dec 28, 2026', ['Mas mabilis na ngayon makita ang pinakabagong AyosGram, hindi na kailangang magpalit ng browser', 'Mas malinis ang itsura, walang shadow, pixel-style pa rin ang buttons at containers', 'Lahat ng dating features nandito pa rin, kasama ang Speak, Share, Download, Undo at History']],
    ['v7.19', 'Dec 28, 2026', ['Bagong pixel-style na itsura ng mga button at container', 'May Speak, Share at Undo na', 'Puwede nang i-star at i-export ang History', 'Mas maayos ang fit ng text sa lahat ng phone']],
    ['v7.18', 'Dec 28, 2026', ['Mas matalino na ang AyosGram', 'Automatic na pumipili ng gumaganang model para tuloy-tuloy ang pag-ayos', 'Mas maaasahan kahit may abala sa serbisyo']],
    ['v7.17', 'Dec 28, 2026', ['Mas mabilis at mas accurate na pag-ayos ng grammar', 'Bagong tahanan ng AyosGram sa ayosgram.islive.here', 'Mas malinis at mas maayos na itsura ng website']],
    ['v7.0', 'Dec 15, 2026', ['Bagong loading screen gamit ang AyosGram logo', 'Mas malinis na profile at settings', 'Mas smooth na galaw at sakto ang fit sa lahat ng device', 'History: may kumpirmasyon bago burahin lahat']],
    ['v6.5', 'Dec 12, 2026', ['Tama na ang label: Taglish ang lalabas sa halong Tagalog at English', 'Mas accurate na pagkilala ng wika']],
    ['v6.1', 'Dec 12, 2026', ['Changelog at History buttons sa main screen', 'Paste button at word counter', 'Malinis na Clear at Fix Grammar buttons']],
    ['v6.0', 'Dec 12, 2026', ['Pinapanatili ang Taglish, tono, emojis at format ng mensahe mo', 'Inaayos lang ang mali: spelling, punctuation, capitalization at grammar', 'Libre pa rin, walang sign-up']],
    ['v2.0', 'Dec 11, 2026', ['Ipinanganak ang AyosGram: bagong pangalan at logo', 'Suportado ang English, Tagalog/Taglish, Spanish at 30+ pang wika', 'Bawat ayos may label: Spelling, Grammar, Punctuation o Capitalization']],
    ['v1.0', 'Dec 11, 2026', ['Inilunsad ang AyosGram']]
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
    document.getElementById('historyExport').hidden = !items.length;
    if (!items.length) { list.innerHTML = '<p class="history-empty">No fixes yet. Your last 10 fixes will appear here.</p>'; return; }
    list.innerHTML = '';
    items.forEach(function (h, idx) {
      var wrap = document.createElement('div'); wrap.className = 'history-row';
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'history-item';
      var inp = document.createElement('span'); inp.className = 'history-in'; inp.textContent = h.input;
      var out = document.createElement('span'); out.className = 'history-out'; out.textContent = h.corrected;
      btn.appendChild(inp); btn.appendChild(out);
      var star = document.createElement('button');
      star.type = 'button'; star.className = 'history-star' + (h.fav ? ' fav' : '');
      star.setAttribute('aria-label', h.fav ? 'Remove favorite' : 'Add favorite');
      star.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="' + (h.fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.5 6 .9-4.4 4.2 1.1 6-5.4-2.9L6.6 19.6l1.1-6L3.3 9.4l6-.9z"/></svg>';
      star.addEventListener('click', function () {
        var all = loadHistory();
        if (all[idx]) { all[idx].fav = !all[idx].fav; try { localStorage.setItem('ayosgram-history', JSON.stringify(all)); } catch (e) {} }
        renderHistory();
      });
      wrap.appendChild(btn); wrap.appendChild(star);
      btn.addEventListener('click', function () {
        var box = document.getElementById('inputText');
        box.value = h.input;
        box.dispatchEvent(new Event('input'));
        closeModal('historyModal');
        box.focus();
      });
      list.appendChild(wrap);
    });
  }
  document.getElementById('historyExport').addEventListener('click', function () {
    var items = loadHistory();
    if (!items.length) return;
    var text = items.map(function (h, i) { return (i + 1) + '. ' + (h.fav ? '[Favorite] ' : '') + '\nOriginal: ' + h.input + '\nFixed: ' + h.corrected; }).join('\n\n');
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ayosgram-history.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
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
