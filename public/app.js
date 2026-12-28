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
      localStorage.setItem('ayosgram-history', JSON.stringify(items.slice(0, 10)));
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
    ['v7.9', 'Dec 28, 2026', ['Admin: one section at a time from the menu, add your own API URL + key + model, header overlap fixed']],
    ['v7.8', 'Dec 28, 2026', ['Admin: add multiple API keys per provider with automatic rotation, cleaner containers, useless settings removed']],
    ['v7.7', 'Dec 28, 2026', ['Admin dashboard redesigned: sidebar layout, KPI stat cards, API usage bars and status pills']],
    ['v7.6', 'Dec 28, 2026', ['Admin panel refreshed with the AyosGram logo, gradient title and dark mode that follows your system']],
    ['v7.5', 'Dec 28, 2026', ['Bigger free API pool: Gemini Flash-Lite, Groq, OpenRouter, SambaNova and more, staggered race saves free credits', 'Faster and more accurate fixes']],
    ['v7.4', 'Dec 22, 2026', ['API models updated to current versions so every provider answers — Groq GPT-OSS 120B, Gemini 3.8 Flash, DeepSeek Flash, Cerebras GPT-OSS 120B, OpenRouter Gemma 4 31B free', 'Same multi-API race: fastest valid answer wins']],
    ['v7.3', 'Dec 18, 2026', ['Multi-API upgrade: DeepSeek, Groq, Cerebras, Gemini, OpenRouter and Pollinations race together, fastest valid answer wins', 'More accurate and much faster fixes']],
    ['v7.2', 'Dec 15, 2026', ['More reliable AI connection — supports a free API key on the server so fixes do not hit the anonymous limit']],
    ['v7.1', 'Dec 15, 2026', ['Grammar rules locked in exactly as specified — meaning, tone and Taglish preserved', 'Admin panel: menu button with all tools, visitor tracking and API usage']],
    ['v7.0', 'Dec 15, 2026', ['New loading screen with the AyosGram logo', 'Cleaner profile — developer card removed', 'History clear-all now asks Are you sure? with a 2-second safety wait', 'Smoother animations and perfect fit on every device', 'Stronger security and more reliable maintenance mode', 'IP and location information fixed']],
    ['v6.6', 'Dec 13, 2026', ['Information fixed: IP address, location and network now load properly']],
    ['v6.5', 'Dec 12, 2026', ['Language label fixed: Taglish now shows as Taglish, not just Tagalog', 'More accurate language detection for mixed messages']],
    ['v6.4', 'Dec 12, 2026', ['Compact perfect-fit UI, tuned for iPhone', 'Information in profile: device, IP address and location', 'Faster, more reliable API with a backup checker']],
    ['v6.3', 'Dec 12, 2026', ['Fixed "saveHistory is not defined" error after a fix', 'Paste button and History restore fixed']],
    ['v6.2', 'Dec 12, 2026', ['Changelog moved out of the profile — use the Changelog button on the main screen']],
    ['v6.1', 'Dec 12, 2026', ['Changelog and History buttons on the main screen', 'Corrections list fixed — every change now shows with its label', 'Paste button and word counter added', 'Clear and Fix Grammar buttons are now clean text']],
    ['v6.0', 'Dec 12, 2026', ['Now powered by AI API with a custom grammar-fixer prompt', 'Preserves Taglish, tone, emojis and formatting — fixes only what is wrong', 'Old local engine and data files removed; lighter and simpler', 'Still free, no sign-up, no API key']],
    ['v5.0', 'Dec 12, 2026', ['Maximum Engine at 100MB+ scale: big-data shards loaded per language, cached like big-company systems', 'Dictionaries for 21 languages (about 2.2 million words) plus a 250,000-pair English context model for smarter spelling choices', 'Full verb conjugations for Spanish, French, Portuguese, Italian and German — agreement fixed in every tense', 'About 90,000 German nouns with genders and plurals, 539,000 Tagalog affixed forms, and a world cities and names database for capitalization', 'English part-of-speech lexicon, inflected forms, phrasal verbs, idioms and collocations']],
    ['v4.0', 'Dec 11, 2026', ['Maximum Engine at MB scale: dictionaries for 21 languages, about 744,000 words', 'New grammar tables: 167 irregular verbs, 311 preposition collocations, Spanish/French/Portuguese/Italian conjugations, German noun genders', 'Full correction packs for Italian, Dutch, Turkish, Polish, Swedish, Danish, Finnish, Czech, Hungarian, Romanian, Greek, Ukrainian, Russian and Vietnamese', '516-case regression suite, all passing']],
    ['v3.0', 'Dec 11, 2026', ['Maximum Engine: big frequency dictionaries for 7 languages', 'Grammarly-style rules: collocations, question tags, conditionals, gerunds, commas', 'AI double-check pass for longer texts', '444-case regression suite, all passing']],
    ['v2.4', 'Dec 11, 2026', ['Logo stays light in dark mode', 'Upgraded engine: verb forms, homophones, plurals, proper nouns', 'Better Tagalog, Spanish, French, German, Indonesian and Portuguese', '129-case regression suite']],
    ['v2.3', 'Dec 11, 2026', ['Cleaner look: extra labels and notes removed', 'New simple line icons — no more emoji icons', 'Detected language now shows as a small pill', 'Includes the v2.2 mobile tap and Chrome color fixes']],
    ['v2.2', 'Dec 11, 2026', ['Mobile fix: logo/settings button now reliably tappable on phones', 'Fixed Chrome auto-dark washing out colors — true Discord-gray + gradient title on mobile', 'Bigger tap targets and safer touch handling']],
    ['v2.1', 'Dec 11, 2026', ['Bug-fix release: emails and links are no longer mangled', 'Bigger dictionaries — "lazy", "park", "palagi", "handa" and hundreds more words fixed', 'Tagalog multi-clause punctuation and Spanish gender agreement fixes', 'Portuguese detection improved', 'Corrections list spacing and labels polished; stale results clear when you type', 'Faster fixes with a smarter AI fast-path']],
    ['v2.0', 'Dec 11, 2026', ['AyosGram is born — new name, new logo (the a-check)', 'All-languages engine: detection + spell/typo + rules + LanguageTool + AI correction', 'All languages supported — English, Taglish, Spanish, French, German, and 30+ more', 'Every fix now labeled: Spelling, Grammar, Punctuation, Capitalization, or Clarity', 'Clarity pass removes wordy phrases like "in order to" and "due to the fact that"']],
    ['v1.9', 'Dec 11, 2026', ['Discord-style gray dark mode (as Grammar Fixer)', 'Full-screen settings page with featured Developer']],
    ['v1.4', 'Dec 11, 2026', ['Stronger Taglish engine — "sya" correctly becomes "siya"']],
    ['v1.0', 'Dec 11, 2026', ['Launched as Grammar Fixer']]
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
    if (!items.length) { list.innerHTML = '<p class="history-empty">No fixes yet. Your last 10 fixes will appear here.</p>'; return; }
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
