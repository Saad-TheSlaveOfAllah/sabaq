/* Sabaq: the interface. Engine lives in core.js (prayer times), quran.js, store.js, partner.js and content.js. */
(function () {
  'use strict';
  var Q = Quran, S = Store, P = Partner, C = Content;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (n) { return Number(n).toLocaleString('en-US'); };

  /* ---------- storage and state ---------- */
  var store = (function () {
    try { localStorage.setItem('sabaq:t', '1'); localStorage.removeItem('sabaq:t'); return localStorage; }
    catch (e) { var m = {}; return { getItem: function (k) { return m[k] || null; }, setItem: function (k, v) { m[k] = v; } }; }
  })();
  var ST = S.load(store);
  var persist = function () { S.save(store, ST); };
  var UI = { hf: 'guard', tab: 'home', sa: 'partner', reader: null, mood: null, tc: null, query: '', flash: '' };
  var TABS = [['home', 'Aaj', 'home'], ['read', 'Parho', 'read'], ['saathi', 'Saathi', 'saathi'], ['salah', 'Salah', 'salah'], ['tadabbur', 'Tadabbur', 'tadabbur']];

  var ICON = {
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    read: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
    saathi: '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15.5 14.3c2.9-.4 5.5 1.7 5.5 4.7"/>',
    salah: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    tadabbur: '<path d="M12 3l2.2 5.3L20 9l-4.2 3.8L17 18.5 12 15.6 7 18.5l1.2-5.7L4 9l5.8-.7z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    bookmark: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    play: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', next: '<path d="M6 5l9 7-9 7zM19 5v14"/>', prev: '<path d="M18 5l-9 7 9 7zM5 5v14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>'
  };
  var svg = function (name, cls) { return '<svg viewBox="0 0 24 24"' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true">' + ICON[name] + '</svg>'; };

  /* eight pointed star, two squares laid over each other */
  function starPath(R) {
    var r = R * 0.7654, p = [];
    for (var i = 0; i < 16; i++) { var a = (i * 22.5 - 90) * Math.PI / 180, d = i % 2 ? r : R; p.push((i ? 'L' : 'M') + (Math.cos(a) * d).toFixed(2) + ' ' + (Math.sin(a) * d).toFixed(2)); }
    return p.join('') + 'Z';
  }
  var STAR11 = starPath(11), STAR20 = starPath(20), STAR12 = starPath(12);
  var starSvg = function (cls) { return '<svg viewBox="-12 -12 24 24" class="' + cls + '" aria-hidden="true"><path d="' + STAR11 + '"/></svg>'; };

  /* ---------- time ---------- */
  var CITY = function () { return CITIES.find(function (c) { return c.id === ST.profile.city; }) || CITIES[0]; };
  var today = function () { return nowIn(CITY().tz).date; };
  var nowMin = function () { return nowIn(CITY().tz).min + new Date().getSeconds() / 60; };
  var hhmm = function (s) { var p = (s || '20:00').split(':'); return (+p[0]) * 60 + (+p[1]); };
  var pcache = {};
  function prayers(date) {
    var key = ST.profile.city + date, hit = pcache[key];
    if (!hit) { var r = ram(date); hit = pcache[key] = prayerTimes(CITY(), date, 1, r.inR); }
    return hit;
  }
  function ram(date) {
    var p = ST.profile, t = date || today(), rday = S.between(p.rstart, t) + 1, demo = false;
    if (p.demoDay > 0) { rday = p.demoDay; demo = true; }
    return { rday: rday, inR: rday >= 1 && rday <= 30, demo: demo, daysTo: rday < 1 ? 1 - rday : 0 };
  }
  var fmtDay = function (d) { var q = d.split('-').map(Number); return new Date(Date.UTC(q[0], q[1] - 1, q[2])).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
  var fmtLong = function (d) { var q = d.split('-').map(Number); return new Date(Date.UTC(q[0], q[1] - 1, q[2])).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
  var clock = function (secs) { secs = Math.max(0, Math.round(secs)); var h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60); return h ? h + 'h ' + pad2(m) + 'm' : m + ' min'; };

  /* ---------- art ---------- */
  function dome(cx, by, r) { var h = r * 1.15; return 'M' + (cx - r) + ' ' + by + 'A' + r + ' ' + h + ' 0 0 1 ' + (cx + r) + ' ' + by + 'Z M' + (cx - 1.2) + ' ' + (by - h - 9) + 'h2.4v9h-2.4Z'; }
  function minaret(x, by, w, h) { return 'M' + x + ' ' + by + 'V' + (by - h) + 'h' + w + 'V' + by + 'Z M' + (x - 2) + ' ' + (by - h * 0.72) + 'h' + (w + 4) + 'v3h-' + (w + 4) + 'Z M' + (x - 1) + ' ' + (by - h) + 'L' + (x + w / 2) + ' ' + (by - h - w * 2) + 'L' + (x + w + 1) + ' ' + (by - h) + 'Z'; }
  var STARS = [[28, 26, 1.4], [74, 54, 1], [120, 22, 1.2], [176, 40, 1], [236, 18, 1.5], [282, 52, 1], [318, 28, 1.2], [372, 66, 1], [52, 96, 1], [210, 82, 1], [352, 118, 1.2], [14, 140, 1]];
  function skyArt(id) {
    var by = 300, s = '<svg class="sky-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><mask id="m' + id + '"><rect width="400" height="300" fill="#fff"/><circle cx="341" cy="50" r="15" fill="#000"/></mask></defs>';
    s += STARS.map(function (t) { return '<circle cx="' + t[0] + '" cy="' + t[1] + '" r="' + t[2] + '" style="fill:var(--star);opacity:.5"/>'; }).join('');
    s += '<circle cx="332" cy="56" r="17" mask="url(#m' + id + ')" style="fill:var(--moon)"/>';
    s += '<path style="fill:var(--sil1)" d="M0 ' + by + 'V250h40V' + by + 'Z' + dome(70, 262, 22) + minaret(110, by, 7, 70) + dome(350, 266, 24) + minaret(300, by, 7, 78) + 'M0 ' + by + 'H400V270H0Z"/>';
    s += '<path style="fill:var(--sil2)" d="' + dome(150, 272, 30) + dome(256, 276, 26) + minaret(100, by, 8, 96) + minaret(298, by, 8, 90) + 'M0 ' + by + 'H400V280H0Z"/>';
    s += '<path style="fill:var(--sil3)" d="' + dome(200, 286, 50) + minaret(128, by, 9, 112) + minaret(264, by, 9, 112) + 'M60 ' + by + 'V288h280V' + by + 'Z"/>';
    return s + '</svg>';
  }
  function lanterns() {
    function one(x, len, sc) {
      return '<g transform="translate(' + x + ' 0) scale(' + sc + ')"><line x1="0" y1="0" x2="0" y2="' + len + '" stroke="#CDB8F6" stroke-width="1.5"/>' +
        '<path d="M-9 ' + len + 'h18l-3 -6h-12z" fill="#E8A63A"/><path d="M-12 ' + (len + 3) + 'L-16 ' + (len + 34) + 'L0 ' + (len + 46) + 'L16 ' + (len + 34) + 'L12 ' + (len + 3) + 'Z" fill="#F6BE4F" opacity=".95"/>' +
        '<path d="M0 ' + (len + 3) + 'V' + (len + 46) + 'M-8 ' + (len + 4) + 'L-9 ' + (len + 38) + 'M8 ' + (len + 4) + 'L9 ' + (len + 38) + '" stroke="#7A4B00" stroke-width="1" fill="none" opacity=".5"/>' +
        '<circle cx="0" cy="' + (len + 22) + '" r="22" fill="#FFD98A" opacity=".18"/></g>';
    }
    return '<svg class="lanterns" viewBox="0 0 120 120" aria-hidden="true">' + one(40, 14, 1) + one(92, 30, .8) + '</svg>';
  }

  /* ---------- small helpers ---------- */
  var toastT = null;
  function toast(msg) {
    var t = $('#toast'); $('#toast-text').textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 3000);
  }
  function burst(el) {
    if (!el || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var r = el.getBoundingClientRect(), b = document.createElement('div'), colors = ['#F2B233', '#17745A', '#A58DFF', '#FF6A3D', '#7E9CFF'];
    b.className = 'burst'; b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top + r.height / 2) + 'px';
    for (var i = 0; i < 16; i++) {
      var a = Math.PI * 2 * i / 16 + Math.random() * .4, d = 46 + Math.random() * 60, p = document.createElement('i');
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px'); p.style.setProperty('--c', colors[i % 5]);
      b.appendChild(p);
    }
    document.body.appendChild(b); setTimeout(function () { b.remove(); }, 900);
  }
  function copyText(text, msg) {
    var fallback = function () { openSheet('<div class="grab"></div><h2>Copy karo</h2><p class="tiny" style="margin:6px 0 12px">Text ko select karke copy kar lo.</p><textarea id="copy-box" readonly rows="6">' + esc(text) + '</textarea><button class="btn block ink" style="margin-top:12px" data-act="sheet-close">Theek hai</button>'); var b = $('#copy-box'); if (b) { b.focus(); b.select(); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(msg || 'Copy ho gaya'); }, fallback); else fallback();
  }
  var initial = function (n) { return (String(n || '?').trim()[0] || '?').toUpperCase(); };

  /* ---------- notifications ---------- */
  function notify(title, body) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.showNotification(title, { body: body, icon: 'icons/icon-192.png', tag: 'sabaq' }); else new Notification(title, { body: body }); }, function () { new Notification(title, { body: body }); });
      } else new Notification(title, { body: body });
    } catch (e) {}
  }
  function once(key) {
    var d = today(), rec; try { rec = JSON.parse(store.getItem('sabaq:notified') || '{}'); } catch (e) { rec = {}; }
    if (rec.d !== d) rec = { d: d, k: [] };
    if (rec.k.indexOf(key) >= 0) return false;
    rec.k.push(key); try { store.setItem('sabaq:notified', JSON.stringify(rec)); } catch (e) {} return true;
  }
  function reminderTick() {
    var t = today(), n = nowMin(), pr = ST.profile;
    if (pr.remind && n >= hhmm(pr.remindTime) && S.day(ST, t).n === 0 && once('daily')) {
      var s = S.streak(ST, t);
      notify('Sabaq', s.current ? 'Aaj ki ayah baqi hai. ' + s.current + ' din ka streak bachaiye.' : 'Aaj ki ayah baqi hai. Sirf ek ayah bhi kaafi hai.');
    }
    if (pr.salahRemind) {
      var pt = prayers(t);
      ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (k, i) {
        if (n >= pt[k] && n < pt[k] + 5 && !S.salahDay(ST, t)[i] && once('salah' + i)) notify('Sabaq: ' + ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'][i], 'Namaz ka waqt ho gaya.');
      });
    }
  }
  function permState() { return ('Notification' in window) ? Notification.permission : 'unsupported'; }
  function askPermission(cb) {
    if (!('Notification' in window)) { toast('Yeh browser notifications support nahi karta. Calendar reminder use karo.'); return cb && cb(); }
    if (Notification.permission === 'granted') return cb && cb();
    try { var r = Notification.requestPermission(function (p) { cb && cb(p); }); if (r && r.then) r.then(function (p) { cb && cb(p); }); } catch (e) { cb && cb(); }
  }
  function calTimes() {
    var d = today().replace(/-/g, ''), s = hhmm(ST.profile.remindTime), e = s + 10, f = function (m) { return pad2(Math.floor(m / 60) % 24) + pad2(m % 60) + '00'; };
    return { d: d, s: f(s), e: f(e) };
  }
  function gcalUrl() {
    var c = calTimes(), q = encodeURIComponent;
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + q('Sabaq: aaj ki ayah') + '&details=' + q('Sirf ek ayah parho aur hasanaat kamao. Sabaq kholo.') + '&dates=' + c.d + 'T' + c.s + '/' + c.d + 'T' + c.e + '&recur=' + q('RRULE:FREQ=DAILY') + '&ctz=' + q(CITY().tz);
  }
  function downloadIcs() {
    var c = calTimes();
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sabaq//EN', 'BEGIN:VEVENT', 'UID:sabaq-daily@sabaq', 'DTSTAMP:' + c.d + 'T000000Z', 'DTSTART:' + c.d + 'T' + c.s, 'DTEND:' + c.d + 'T' + c.e, 'RRULE:FREQ=DAILY', 'SUMMARY:Sabaq: aaj ki ayah', 'DESCRIPTION:Sirf ek ayah parho aur hasanaat kamao.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Sabaq', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    try {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'sabaq-reminder.ics';
      document.body.appendChild(a); a.click(); a.remove(); toast('Reminder file bana di. Agar kuch download na ho to Google Calendar button use karo.');
    } catch (e) { toast('Download nahi ho saka. Google Calendar button use karo.'); }
  }

  /* ---------- reading helpers ---------- */
  function nextIdx() { return ST.last == null ? 0 : Math.min(Q.total - 1, ST.last + 1); }
  function surahCounts() {
    var c = new Array(115).fill(0);
    Object.keys(ST.reads).forEach(function (k) { c[Q.at(+k).s]++; });
    return c;
  }
  function openReader(idx, tab) {
    var a = Q.at(idx);
    UI.reader = { n: a.s, from: Math.max(1, a.a), focus: idx }; go('read', true);
  }
  function dailyCard() {
    var d = today(), h = 0; for (var i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) % 100003;
    return C.CARDS[h % C.CARDS.length];
  }
  function arHtml(idx, ar) {
    if (Q.script === 'indopak' && Q.indopak) return esc(Q.arabic(idx));
    var t = Q.display(ar);
    return ST.profile.tajweed !== false && Tajweed.ready ? Tajweed.html(idx, t) : esc(t);
  }
  var mottoText = '';
  function motto() { if (!mottoText && Q.ready) mottoText = C.MOTTO.pick(Q.at(Q.idx(C.MOTTO.ref[0], C.MOTTO.ref[1])).ar); return mottoText; }

  /* ---------- HOME ---------- */
  function vHome() {
    var t = today(), pr = ST.profile, tot = S.totals(ST), stk = S.streak(ST, t), d = S.day(ST, t), goal = pr.goal;
    var pct = Math.min(1, d.n / goal), done = d.n >= goal, circ = 2 * Math.PI * 54, nxt = Q.at(nextIdx());
    var tl = C.TAGLINES[Math.floor(Date.parse(t) / 864e5) % C.TAGLINES.length];
    var h = '<section class="greet"><p class="script">Assalamu alaikum' + (pr.name ? ', ' + esc(pr.name) : '') + '</p><p class="soft">' + tl[0] + ' ' + tl[1] + '</p></section>';

    h += '<section class="hero" aria-label="Aaj ka sabaq">' + skyArt('h') +
      '<div class="hero-row"><div class="ring' + (done ? ' done' : '') + '"><svg viewBox="0 0 132 132" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB347"/><stop offset=".5" stop-color="#FF6A3D"/><stop offset="1" stop-color="#D6246E"/></linearGradient><linearGradient id="rgd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7BE0B5"/><stop offset="1" stop-color="#17745A"/></linearGradient></defs><circle class="trk" cx="66" cy="66" r="54"/><circle class="val" cx="66" cy="66" r="54" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + (circ * (1 - pct)).toFixed(1) + '"/></svg>' +
      '<div class="ring-c"><b class="num">' + d.n + '</b><span>/ ' + goal + ' AYAT</span></div></div>' +
      '<div><p class="eyebrow" style="color:inherit;opacity:.75">Aaj ka sabaq</p><h2>' + (done ? 'Mashallah!' : 'Aaj ki ayah') + '</h2><p class="sub">' +
      (done ? 'Aaj ka sabaq mukammal. Aur parho to hasanaat barhte jayenge.' : 'Sirf ' + (goal - d.n) + ' ayah baqi. Ek ayah bhi kaafi hai.') + '</p></div></div>' +
      '<div class="hero-cta"><button class="btn block ink" data-act="continue">' + svg('read') + (done ? 'Aur parho' : 'Ayah parho') + ' <span class="tiny" style="color:inherit;opacity:.7">' + esc(nxt.surah.tr) + ' ' + nxt.s + ':' + nxt.a + '</span></button></div></section>';

    var nudge = !done && nowMin() >= hhmm(pr.remindTime);
    if (nudge) h += '<div class="notice warn"><b>Aaj ki ayah abhi baqi hai.</b> ' + (stk.atRisk ? stk.current + ' din ka streak bachane ke liye sirf ek ayah parho.' : 'Sirf ek ayah se shuruaat karo.') + '</div>';

    h += '<section class="hasa">' + starSvg('star') + '<div><span class="label">Kul hasanaat</span><b class="num" data-count="' + tot.hasanaat + '">' + num(tot.hasanaat) + '</b><p>Aaj: +' + num(d.L * 10) + ' · ' + num(tot.letters) + ' huroof</p></div></section>' +
      '<div style="display:flex;justify-content:flex-end;margin:-8px 4px 0"><button class="undo" data-act="hasa-info">Hasanaat ka hisaab kaise lagta hai?</button></div>';

    var gd = S.guardDay(ST, t);
    h += '<section class="card peach"><div class="bannerline"><div><b class="head" style="font-size:1.0625rem">Hasanaat ki hifazat</b><p class="tiny" style="margin-top:4px">Neki kamana aasan, sambhalna mushkil. Aaj ka muhasaba: ' + gd.k.filter(Boolean).length + '/' + C.GUARD.length + ' · istighfar ' + gd.i + '</p></div><button class="btn sm ink" data-act="goto" data-tab="hifazat" data-hf="guard">Dekho</button></div><div style="margin-top:10px"><button class="undo" data-act="goto" data-tab="hifazat" data-hf="kabair">Kabair gunahon ki list (4:31)</button></div></section>';
    h += '<div class="stat3"><div class="stat"><b class="num" data-count="' + stk.current + '">' + stk.current + '</b><span>Din streak</span></div><div class="stat"><b class="num" data-count="' + stk.best + '">' + stk.best + '</b><span>Behtareen</span></div><div class="stat"><b class="num">' + S.week(ST, t).reduce(function (a, x) { return a + x.n; }, 0) + '</b><span>Is hafte ayat</span></div></div>';

    h += '<section class="card"><div class="row between"><b class="head">Quran ka safar</b><span class="tiny num">' + num(tot.unique) + ' / ' + num(Q.total) + ' ayat</span></div><div class="journey"><i style="width:' + Math.max(tot.unique ? 1.5 : 0, tot.unique / Q.total * 100).toFixed(1) + '%"></i></div><p class="tiny" style="margin-top:8px">Alag alag ayat jo tum ne parhi hain. ' + (tot.unique ? '' : 'Pehli ayah se shuru karo.') + '</p></section>';

    h += ramCard();

    h += '<section class="motto"><svg class="mark" viewBox="-22 -22 44 44"><path d="' + STAR20 + '"/></svg><span class="ar" lang="ar">' + esc(Q.display(motto())) + '</span><p class="script">' + C.MOTTO.ur + '</p><p>Al-Baqarah 2:148 · ' + C.MOTTO.en + '</p><div style="margin-top:12px"><button class="btn sm ink" data-act="goto" data-tab="saathi" data-sa="ch">Muqabla dekho</button></div></section>';

    h += partnerMini() + tadabburTeaser() + salahMini();
    return h;
  }

  function ramCard() {
    var R = ram(), t = today(), tot = S.totals(ST);
    if (R.rday > 30 && !R.demo) return '';
    if (R.rday < 1) {
      if (R.daysTo > 150) return '';
      return '<section class="ram">' + lanterns() + '<p class="eyebrow">Ramadan aane wala hai' + '</p><h2>Ramadan</h2><p class="soft" style="font-size:1.125rem;margin-top:4px"><b class="big num" style="font-size:2.4rem">' + R.daysTo + '</b> din baqi · ' + fmtLong(ST.profile.rstart) + '</p>' +
        '<p style="margin-top:8px;font:300 1rem/1.4 var(--f-soft)">Abhi se aadat banao. Roz taqreeban 208 ayat (ek juz) parhne se Ramadan mein Quran khatam hota hai.</p>' +
        '<div class="row" style="margin-top:14px;flex-wrap:wrap"><button class="btn sm" data-act="ch-add" data-id="khatam">Takmeel challenge</button><button class="btn sm ghost" data-act="demo-ram">Ramadan ka preview</button></div></section>';
    }
    var pt = prayers(t), n = nowMin(), k = S.khatam(ST, R.rday, Q.total);
    var night = n >= pt.maghrib ? R.rday + 1 : R.rday, taaq = R.rday >= 20 && night % 2 === 1 && night <= 29;
    var iftarTxt = n < pt.maghrib ? clock((pt.maghrib - n) * 60) : 'ho gaya';
    var h = '<section class="ram">' + lanterns() + '<p class="eyebrow">' + (R.rday >= 20 ? 'Aakhri ashra' : 'Ramadan') + (R.demo ? '<span class="demo-tag">PREVIEW</span>' : '') + '</p><h2>Ramadan Mubarak</h2><p style="font:300 1.0625rem/1.3 var(--f-soft);margin-top:4px">Din <b class="num">' + R.rday + '</b> / 30</p>' +
      '<div class="grid2"><div class="mini"><b class="num">' + fmtTime(pt.maghrib) + '</b><span>Iftar · ' + (n < pt.maghrib ? iftarTxt + ' baqi' : 'iftar ' + iftarTxt) + '</span></div><div class="mini"><b class="num">' + fmtTime(pt.fajr - 10) + '</b><span>Sehri khatam · Fajr ' + fmtTime(pt.fajr) + '</span></div>' +
      '<div class="mini"><b class="num">' + num(k.perDay) + '</b><span>ayat roz, Quran mukammal karne ke liye</span></div><div class="mini"><b class="num">' + Math.round(tot.unique / Q.total * 100) + '%</b><span>' + (k.ahead >= 0 ? num(k.ahead) + ' ayat aage ho' : num(-k.ahead) + ' ayat peeche ho') + '</span></div></div>' +
      '<p style="margin-top:12px;font:300 1rem/1.4 var(--f-soft)">Aaj raat Taraweeh mein aksar masjidon mein <b>Juz ' + Math.min(30, R.rday) + '</b> hota hai. Apni masjid ka schedule check kar lo.</p>' +
      '<div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn sm" data-act="open-juz" data-j="' + Math.min(30, R.rday) + '">Juz ' + Math.min(30, R.rday) + ' kholo</button><button class="btn sm ghost" data-act="ch-add" data-id="khatam">Takmeel challenge</button>' + (R.demo ? '<button class="btn sm ghost" data-act="demo-off">Preview band</button>' : '') + '</div>';
    if (R.rday >= 20) {
      var du = C.DUAS.qadr;
      h += '<div class="dua"><p class="eyebrow" style="margin-bottom:4px">' + (taaq ? 'Raat ' + night + ' · taaq raat' : 'Aakhri ashra · agli taaq raat ' + (night % 2 ? night + 2 : night + 1)) + '</p><span class="ar" lang="ar">' + du.ar + '</span><p>' + du.tr + '</p><p class="ur-t" lang="ur" dir="rtl" style="font:400 1.3rem/2.2 var(--f-ur);text-align:right;margin:6px 0">' + du.ur + '</p><p>' + du.en + '</p><div style="margin-top:10px"><button class="btn sm ghost" data-act="open-surah" data-n="97">Surah Al-Qadr parho</button></div></div>';
    }
    return h + '</section>';
  }

  function partnerMini() {
    var p = ST.partner, t = today();
    if (!p) return '<section class="card lilac"><div class="bannerline"><div><b class="head" style="font-size:1.0625rem">Saathi ke saath neki mein aage barho</b><p class="tiny" style="margin-top:4px">Ek doosre ko yaad dilao aur streak banao.</p></div><button class="btn sm ink" data-act="goto" data-tab="saathi" data-sa="partner">Saathi jodo</button></div></section>';
    var me = S.day(ST, t).n, done = p.todayN >= p.goal;
    return '<section class="card lilac"><div class="row between"><div class="row"><span class="av them" style="width:44px;height:44px;font-size:1.4rem;margin:0">' + esc(initial(p.name)) + '</span><div><b class="head">' + esc(p.name) + '</b><p class="tiny">' + p.streak + ' din streak · update ' + P.ago(p.ts, Date.now()) + '</p></div></div><button class="btn sm ink" data-act="goto" data-tab="saathi" data-sa="partner">Dekho</button></div>' +
      '<p style="margin-top:10px;font-size:.875rem">' + (done ? 'Saathi ne aaj ki ayah parh li.' : 'Saathi ki aaj ki ayah abhi baqi hai.') + ' Tum: <b>' + me + '</b> · Saathi: <b>' + p.todayN + '</b></p></section>';
  }
  function tadabburTeaser() {
    var c = dailyCard(), a = Q.at(Q.idx(c.ref[0], c.ref[1]));
    return '<section class="card"><div class="row between"><span class="eyebrow">Aaj ka tadabbur</span><span class="tag">' + esc(a.surah.tr) + ' ' + a.s + ':' + a.a + '</span></div><p style="margin-top:10px;font:400 1.35rem/1.3 var(--f-romance)">' + esc(c.ur) + '</p><p class="tiny" style="margin-top:6px">' + esc(c.en) + '</p><div style="margin-top:12px"><button class="btn sm soft" data-act="goto" data-tab="tadabbur">Tadabbur karo</button></div></section>';
  }
  function salahMini() {
    var t = today(), pt = prayers(t), n = nowMin(), a = S.salahDay(ST, t), cnt = a.filter(Boolean).length, nx = nextPrayer(t, n);
    return '<section class="card"><div class="row between"><div><span class="eyebrow">Agli namaz</span><p class="head" style="font-size:1.25rem;margin-top:2px">' + nx.name + ' · ' + fmtTime(nx.t) + '</p><p class="tiny">' + nx.left + ' baqi</p></div><div style="text-align:right"><b class="big num" style="font-size:2rem">' + cnt + '/5</b><p class="tiny">aaj ki namazein</p></div></div><div style="margin-top:12px"><button class="btn sm soft" data-act="goto" data-tab="salah">Salah tracker</button></div></section>';
  }
  var PNAMES = [['Fajr', 'fajr'], ['Dhuhr', 'dhuhr'], ['Asr', 'asr'], ['Maghrib', 'maghrib'], ['Isha', 'isha']];
  function nextPrayer(t, n) {
    var pt = prayers(t);
    for (var i = 0; i < 5; i++) if (pt[PNAMES[i][1]] > n) return { i: i, name: PNAMES[i][0], t: pt[PNAMES[i][1]], left: fmtDur(pt[PNAMES[i][1]] - n) };
    var tm = prayers(S.shift(t, 1)); return { i: 0, name: 'Fajr', t: tm.fajr, left: fmtDur(1440 - n + tm.fajr) };
  }

  /* ---------- READ ---------- */
  function vRead() { return UI.reader ? vReader() : vSurahs(); }
  function surahRows() {
    var q = UI.query.trim().toLowerCase(), cnt = surahCounts();
    return Q.surahs.filter(function (s) { return !q || String(s.n) === q || s.tr.toLowerCase().indexOf(q) >= 0 || s.en.toLowerCase().indexOf(q) >= 0 || s.ur.indexOf(q) >= 0 || s.ar.indexOf(q) >= 0; }).map(function (s) {
      var p = cnt[s.n] / s.v.length * 100;
      return '<button class="sr" data-act="open-surah" data-n="' + s.n + '"><span class="no"><svg viewBox="-12 -12 24 24"><path d="' + STAR12 + '"/></svg><b>' + s.n + '</b></span><span><span class="t">' + esc(s.tr) + '</span><br><span class="m">' + esc(s.en) + ' · ' + (s.t === 'M' ? 'Makki' : 'Madani') + ' · ' + s.v.length + ' ayat</span></span><span class="nm ar" lang="ar">' + s.ar + '</span><span class="bar2"><i style="width:' + p.toFixed(1) + '%"></i></span></button>';
    }).join('') || '<p class="notice">Koi surah nahi mili.</p>';
  }
  function vSurahs() {
    var h = '<div class="sec-h"><h2>Quran parho</h2></div>';
    if (ST.last != null) { var a = Q.at(ST.last), nx = Q.at(nextIdx()); h += '<section class="card peach"><span class="eyebrow">Jahan chhora tha</span><p class="head" style="font-size:1.25rem;margin-top:2px">' + esc(a.surah.tr) + ' · ayah ' + a.a + '</p><div style="margin-top:12px"><button class="btn sm ink" data-act="continue">Agli ayah: ' + esc(nx.surah.tr) + ' ' + nx.s + ':' + nx.a + '</button></div></section>'; }
    h += '<div class="search">' + svg('search') + '<input type="text" id="sq" placeholder="Surah dhoondo: naam ya number" value="' + esc(UI.query) + '" autocomplete="off" aria-label="Surah search"></div>';
    h += '<button class="btn soft block ms-entry" data-act="msearch">' + svg('search') + 'Mazmoon se ayat dhoondo <small>quran.ai</small></button>';
    h += '<div class="scroller" aria-label="Juz">' + Array.apply(null, Array(30)).map(function (_, i) { return '<button class="chip" data-act="open-juz" data-j="' + (i + 1) + '">Juz ' + (i + 1) + '</button>'; }).join('') + '</div>';
    return h + '<div class="surahs" id="slist">' + surahRows() + '</div>';
  }
  /* ---------- recitation player ---------- */
  var AU = { idx: null, playing: false, a: null, tries: [], ti: 0, err: false };
  function auEl() { if (!AU.a) { AU.a = new window.Audio(); AU.a.preload = 'auto';
    AU.a.addEventListener('ended', function () { auStep(1, true); });
    AU.a.addEventListener('play', function () { AU.playing = true; AU.err = false; auPaint(); });
    AU.a.addEventListener('pause', function () { AU.playing = false; auPaint(); });
    AU.a.addEventListener('error', function () { AU.ti++; if (AU.ti < AU.tries.length) { AU.a.src = AU.tries[AU.ti]; AU.a.play().catch(function () {}); } else { AU.playing = false; AU.err = true; auPaint(); toast('Audio load nahi ho saki. Internet check karo.'); } });
  } return AU.a; }
  function auStart(idx) {
    var a = Q.at(idx), el = auEl(), id = ST.profile.reciter || 'alafasy'; if (id === 'qul' && !Recite.qul) id = 'alafasy';
    AU.idx = idx; AU.tries = Recite.urls(id, a.s, a.a); AU.ti = 0; AU.err = false;
    el.src = AU.tries[0]; var pr = el.play(); if (pr && pr.catch) pr.catch(function () {});
    var nx = idx + 1; if (nx < Q.total && Q.at(nx).s === a.s) { var u = Recite.urls(id, a.s, Q.at(nx).a)[0]; try { var pre = new window.Audio(); pre.preload = 'auto'; pre.src = u; AU.pre = pre; } catch (e) {} }
    auFollow(); auPaint(); auMedia(a);
  }
  function auStep(d, fromEnd) {
    if (AU.idx == null) return; var nx = AU.idx + d;
    if (nx < 0 || nx >= Q.total || Q.at(nx).s !== Q.at(AU.idx).s) { if (fromEnd) { AU.playing = false; auPaint(); } return; }
    auStart(nx);
  }
  function auToggle(idx) {
    if (AU.idx === idx && AU.a && !AU.err) { if (AU.a.paused) AU.a.play().catch(function () {}); else AU.a.pause(); return; }
    auStart(idx);
  }
  function auStop() { if (AU.a) { AU.a.pause(); AU.a.removeAttribute('src'); AU.a.load(); } AU.idx = null; AU.playing = false; auPaint(); render(true); }
  /* keep the playing ayah on screen: open the right page of the reader and scroll to it */
  function auFollow() {
    var a = Q.at(AU.idx);
    if (UI.tab === 'read' && UI.reader && UI.reader.n === a.s) {
      var from = UI.reader.from, to = Math.min(Q.surahs[a.s - 1].v.length, from + 19);
      if (a.a < from || a.a > to) { UI.reader.from = Math.max(1, Math.floor((a.a - 1) / 20) * 20 + 1); render(false); window.scrollTo(0, 0); }
      else render(true);
      var el = $('#ay-' + AU.idx); if (el && el.scrollIntoView) { var r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > window.innerHeight - 170) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
  }
  function auMedia(a) {
    try { if ('mediaSession' in navigator) { navigator.mediaSession.metadata = new window.MediaMetadata({ title: a.surah.tr + ' ' + a.s + ':' + a.a, artist: Recite.name(ST.profile.reciter), album: 'Sabaq' });
      navigator.mediaSession.setActionHandler('play', function () { AU.a.play(); }); navigator.mediaSession.setActionHandler('pause', function () { AU.a.pause(); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { auStep(1); }); navigator.mediaSession.setActionHandler('previoustrack', function () { auStep(-1); }); } } catch (e) {}
  }
  function auPaint() {
    var p = $('#player'); if (!p) return;
    if (AU.idx == null) { p.hidden = true; document.body.classList.remove('has-player'); p.innerHTML = ''; }
    else {
      var a = Q.at(AU.idx); p.hidden = false; document.body.classList.add('has-player');
      p.innerHTML = '<button class="pl-who" data-act="qari"><b>' + esc(a.surah.tr) + ' ' + a.s + ':' + a.a + '</b><small>' + esc(Recite.name(ST.profile.reciter)) + (AU.err ? ' · load nahi hui' : '') + '</small></button>' +
        '<button class="pl-b" data-act="pl-prev" aria-label="Pichli ayah">' + svg('prev') + '</button><button class="pl-b main" data-act="pl-toggle" aria-label="' + (AU.playing ? 'Pause' : 'Play') + '">' + svg(AU.playing ? 'pause' : 'play') + '</button><button class="pl-b" data-act="pl-next" aria-label="Agli ayah">' + svg('next') + '</button><button class="pl-b" data-act="pl-stop" aria-label="Band">' + svg('close') + '</button>';
    }
    $$('.play-btn').forEach(function (b) { var on = +b.dataset.idx === AU.idx && AU.playing; b.setAttribute('aria-pressed', String(on)); b.innerHTML = svg(on ? 'pause' : 'play'); });
    $$('.ayah.playing').forEach(function (x) { if (+x.dataset.idx !== AU.idx) x.classList.remove('playing'); });
    var cur = AU.idx != null && $('#ay-' + AU.idx); if (cur) cur.classList.add('playing');
  }
  function sheetQari() {
    var cur = ST.profile.reciter || 'alafasy';
    openSheet('<div class="grab"></div><div class="row between"><h2>Qari</h2><button class="btn sm ghost" data-act="sheet-close">Band</button></div><div class="chips" style="flex-wrap:wrap;margin:10px 0">' + Recite.list().map(function (r) { return '<button class="chip" data-act="qari-set" data-id="' + r.id + '" aria-pressed="' + (r.id === cur) + '">' + esc(r.name) + '</button>'; }).join('') + '</div><p class="tiny">Audio internet se stream hoti hai (everyayah.com). Offline mein tilawat nahi chalegi, baaqi app chalti rahegi.</p>');
  }

  /* ---------- quran.ai MCP (Quran Foundation) ---------- */
  function mcpBadge(n) { var l = QMCP.label(n); return '<span class="dot ' + l[0] + '"></span>' + esc(l[1]); }
  function mcpLoad(n) {
    if (!window.QMCP || QMCP.src[n] === 'live') return;
    QMCP.loadSurah(Q, n).then(function (changed) {
      if (changed && UI.tab === 'read' && UI.reader && UI.reader.n === n && !sheetOpen()) render(true);
    });
  }
  function mcpStatusPaint() { var el = $('#mcp-src'); if (el && UI.reader) el.innerHTML = mcpBadge(UI.reader.n); var t = $('#mcp-test-out'); if (t) t.innerHTML = mcpTestText(); }
  function mcpTestText() {
    var m = QMCP;
    if (m.status === 'live') return '<b style="color:var(--green)">Connected</b> · ' + esc(m.base) + ' · ' + m.tools.length + ' tools' + (m.tools.length ? ': ' + esc(m.tools.slice(0, 8).join(', ')) : '');
    if (m.status === 'connecting') return 'Connecting…';
    if (m.status === 'offline') return '<b style="color:var(--accent)">Not connected</b> · ' + esc(m.err) + '. App bundled offline text use kar rahi hai.';
    return 'Abhi test nahi kiya.';
  }
  function ayahCard(idx) {
    var a = Q.at(idx), t = today(), L = Q.letters(idx), done = S.readCountToday(ST, idx, t) > 0, bm = ST.bookmarks.indexOf(idx) >= 0, pr = ST.profile;
    return '<article class="ayah' + (AU.idx === idx ? ' playing' : '') + (done ? ' done' : '') + (UI.reader && UI.reader.focus === idx ? ' focus' : '') + '" id="ay-' + idx + '" data-idx="' + idx + '"><div class="ay-top"><span class="badge"><svg viewBox="-12 -12 24 24"><path d="' + STAR12 + '"/></svg><b>' + a.a + '</b></span><span class="ay-meta">' + L + ' huroof · ' + num(L * 10) + ' hasanaat</span><button class="icon-btn play-btn" data-act="play" data-idx="' + idx + '" aria-label="Ayah suno" aria-pressed="' + (AU.idx === idx && AU.playing) + '">' + svg(AU.idx === idx && AU.playing ? 'pause' : 'play') + '</button><button class="icon-btn" data-act="bookmark" data-idx="' + idx + '" aria-pressed="' + bm + '" aria-label="Bookmark">' + svg('bookmark') + '</button></div>' +
      '<p class="ar-t" lang="ar" dir="rtl">' + arHtml(idx, a.ar) + '</p>' + (pr.showUr ? '<p class="ur-t" lang="ur" dir="rtl">' + esc(a.ur) + '</p>' : '') + (pr.showEn ? '<p class="en-t">' + esc(a.en) + '</p>' : '') +
      '<div class="ay-act"><button class="read-btn" data-act="read" data-idx="' + idx + '"' + (done ? ' aria-disabled="true"' : '') + '>' + (done ? svg('check') + 'Parh liya' : 'Parh liya') + '<small>+' + num(L * 10) + '</small></button>' + (done ? '<button class="undo" data-act="undo" data-idx="' + idx + '">Undo</button>' : '') + '<button class="undo tf-btn" data-act="tafsir" data-idx="' + idx + '">Tafsir</button></div></article>';
  }
  var TJKEY = [['n', 'Chhota madd · 2 harakat'], ['p', 'Madd jaaiz · 2/4/6'], ['o', 'Bara madd · 4-5 (ek line)'], ['m', 'Sab se bara · 6 (do lines)'], ['g', 'Ghunnah'], ['f', 'Ikhfa'], ['a', 'Idgham'], ['i', 'Iqlab'], ['q', 'Qalqalah'], ['h', 'Khamosh harf']];
  function tjGuide() {
    return '<details class="tj-guide"' + (ST.profile.tjSeen ? '' : ' open') + '><summary data-act="tj-guide">Rang kaise samjhein?</summary><div class="lg">' +
      '<span class="dot" style="background:var(--tj-n)"></span><span><b>Neela</b>: chhota madd. Sirf 2 harakat khinchna hai.</span>' +
      '<span class="dot" style="background:var(--tj-o)"></span><span><b>Narangi + ek line</b>: bara madd. 4 se 5 harakat khinchna hai.</span>' +
      '<span class="dot" style="background:var(--tj-m)"></span><span><b>Surkh + do lines</b>: sab se bara madd. 6 harakat khinchna hai.</span>' +
      '<span class="dot" style="background:var(--tj-p)"></span><span><b>Sunehra</b>: madd jaaiz. Waqf par 2, 4 ya 6 harakat.</span>' +
      '<span class="dot" style="background:var(--tj-l)"></span><span><b>Dhundla</b>: yeh harf likha hai magar parha nahi jata.</span></div></details>' +
      '<div class="tj-key" aria-label="Tajweed rang">' + TJKEY.map(function (k) { return '<span class="k"><i class="dot" style="background:var(--tj-' + k[0] + ')"></i>' + k[1] + '</span>'; }).join('') + '</div>';
  }
  function stripHtml() {
    var t = today(), d = S.day(ST, t), g = ST.profile.goal, p = Math.min(100, d.n / g * 100);
    return '<span>Aaj ' + d.n + '/' + g + '</span><span class="track"><i style="width:' + p + '%"></i></span><span class="num">+' + num(d.L * 10) + '</span>';
  }
  function vReader() {
    var r = UI.reader, s = Q.surahs[r.n - 1], len = s.v.length, from = Math.min(r.from, len), to = Math.min(len, from + 19), pr = ST.profile;
    var h = '<div class="row between"><button class="btn sm ghost" data-act="reader-close">' + svg('back') + 'Surahs</button><div class="rd-tools"><button class="chip" data-act="tog-ur" aria-pressed="' + pr.showUr + '">Urdu</button><button class="chip" data-act="tog-en" aria-pressed="' + pr.showEn + '">English</button><button class="chip" data-act="size" data-d="-1" aria-label="Chhota text">A-</button><button class="chip" data-act="size" data-d="1" aria-label="Bada text">A+</button></div></div>';
    h += '<div class="rd-head">' + skyArt('r') + '<p class="nm ar" lang="ar">' + s.ar + '</p><h2>' + esc(s.tr) + '</h2><p>' + esc(s.en) + ' · ' + (s.t === 'M' ? 'Makki' : 'Madani') + ' · ' + len + ' ayat · Juz ' + Q.juzOf(Q.offset[s.n]) + '</p></div>';
    h += '<div class="row between" style="margin:0 0 8px"><button class="btn sm" data-act="play-surah">' + svg('play') + 'Surah suno</button><button class="undo" data-act="qari">Qari: ' + esc(Recite.name(ST.profile.reciter)) + '</button></div>';
    h += '<p class="mcp-src" id="mcp-src">' + mcpBadge(r.n) + '</p>'; mcpLoad(r.n);
    if (Q.script === 'indopak') h += '<p class="tiny" style="margin:-2px 0 10px">IndoPak script (QUL). Tajweed rang Uthmani script mein hain: Settings se badal sakte ho.</p>'; else
    h += '<div class="row between" style="margin:-4px 0 10px"><button class="chip" data-act="tog-tj" aria-pressed="' + (pr.tajweed !== false) + '">Tajweed rang</button><button class="undo" data-act="legend">Poori rang list</button></div>';
    if (pr.tajweed !== false && Q.script !== 'indopak') h += tjGuide();
    h += '<div class="progress-strip" id="strip">' + stripHtml() + '</div>';
    if (from === 1 && s.n !== 1 && s.n !== 9) h += '<p class="bism ar" lang="ar">' + esc(Q.script === 'indopak' && Q.indopak ? Q.indopak[1][0] : Q.display(Q.at(0).ar)) + '</p>';
    if (from > 1) h += '<div class="pager"><button class="btn ghost" data-act="pg-prev">Pichli ayat</button></div>';
    for (var a = from; a <= to; a++) h += ayahCard(Q.idx(s.n, a));
    h += '<div class="pager">' + (to < len ? '<button class="btn" data-act="pg-next">Aage ki ayat (' + (to + 1) + '–' + Math.min(len, to + 20) + ')</button>' : (s.n < 114 ? '<button class="btn" data-act="surah-next">Agli surah: ' + esc(Q.surahs[s.n].tr) + '</button>' : '<button class="btn ghost" data-act="reader-close">Quran mukammal. Alhamdulillah</button>')) + '</div>';
    return h;
  }
  function doRead(idx) {
    var t = today(), L = Q.letters(idx);
    if (S.readCountToday(ST, idx, t) > 0) return;
    var before = S.day(ST, t).n, r = S.recordRead(ST, idx, L, t); persist(); buzz(14);
    var el = $('#ay-' + idx);
    if (el) {
      el.outerHTML = ayahCard(idx); el = $('#ay-' + idx);
      var act = $('.ay-act', el), g = document.createElement('span'); g.className = 'gain'; g.textContent = '+' + num(r.hasanaat); act.appendChild(g); setTimeout(function () { g.remove(); }, 1200);
    }
    var st = $('#strip'); if (st) st.innerHTML = stripHtml();
    chip();
    var goal = ST.profile.goal, n = S.day(ST, t).n;
    if (before < goal && n >= goal) { burst($('#strip') || el); toast('Mashallah! Aaj ka sabaq mukammal. ' + S.streak(ST, t).current + ' din ka streak.'); }
  }
  function undoRead(idx) {
    S.undoRead(ST, idx, Q.letters(idx), today()); persist();
    var el = $('#ay-' + idx); if (el) el.outerHTML = ayahCard(idx);
    var st = $('#strip'); if (st) st.innerHTML = stripHtml(); chip();
  }

  /* ---------- SAATHI ---------- */
  function mySnap() {
    var t = today(), stk = S.streak(ST, t), tot = S.totals(ST), d = S.day(ST, t), ch = {};
    ST.challenges.filter(function (c) { return c.duo; }).forEach(function (c) { ch[c.key] = S.progress(ST, c, t, Q.range).value; });
    return { id: ST.profile.id, name: ST.profile.name || 'Saathi', ts: Date.now(), streak: stk.current, best: stk.best, todayN: d.n, goal: ST.profile.goal, week: S.week(ST, t).map(function (x) { return x.n; }), hasanaat: tot.hasanaat, unique: tot.unique, ch: ch };
  }
  var appUrl = function () { return /^https?:/.test(location.protocol) ? location.origin + location.pathname : ''; };
  function bars(arr, cls) { var mx = Math.max.apply(null, arr.concat([1])); return '<div class="weekbars ' + (cls || '') + '" aria-hidden="true">' + arr.map(function (v) { return '<i class="' + (v ? '' : 'zero') + '" style="height:' + (v ? Math.max(12, v / mx * 100) : 8) + '%"></i>'; }).join('') + '</div>'; }
  function cmpRow(label, a, b) { return '<div class="cmp"><b class="num' + (a > b ? ' lead' : '') + '">' + num(a) + '</b><span>' + label + '</span><b class="num' + (b > a ? ' lead' : '') + '">' + num(b) + '</b></div>'; }

  function vSaathi() {
    var h = '<div class="seg" role="group" aria-label="Saathi ya Muqabla"><button data-act="sa" data-v="partner" aria-pressed="' + (UI.sa === 'partner') + '">Saathi</button><button data-act="sa" data-v="ch" aria-pressed="' + (UI.sa === 'ch') + '">Muqabla</button></div>';
    return h + (UI.sa === 'partner' ? vPartner() : vChallenges());
  }
  function vPartner() {
    var p = ST.partner, t = today(), me = mySnap(), code = P.encode(me), h = '';
    if (!ST.profile.name) h += '<div class="notice warn">Saathi ko tumhara naam nazar aaye, isliye settings mein apna naam likh do.</div>';
    if (p) {
      var stale = P.isStale(p, Date.now()), msgs = P.messages({ name: ST.profile.name }, p), wk = S.week(ST, t).map(function (x) { return x.n; });
      var mine = wk.reduce(function (a, b) { return a + b; }, 0), theirs = p.week.reduce(function (a, b) { return a + b; }, 0);
      h += '<section class="card duo"><div class="duo-h"><div><div class="av">' + esc(initial(ST.profile.name || 'Me')) + '</div><div class="nm">' + esc(ST.profile.name || 'Tum') + '</div></div><span class="vs">VS</span><div><div class="av them">' + esc(initial(p.name)) + '</div><div class="nm">' + esc(p.name) + (p.sample ? ' <span class="tag">sample</span>' : '') + '</div></div></div>' +
        cmpRow('Din streak', me.streak, p.streak) + cmpRow('Aaj ki ayat', me.todayN, p.todayN) + cmpRow('Is hafte', mine, theirs) + cmpRow('Hasanaat', me.hasanaat, p.hasanaat) + cmpRow('Naye ayat', me.unique, p.unique) +
        '<div class="grid2c" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' + bars(wk) + bars(p.week, 'them') + '</div><p class="tiny" style="text-align:center">Pichle 7 din</p>' +
        '<p class="tiny" style="text-align:center">Saathi ki update ' + P.ago(p.ts, Date.now()) + '</p></section>';
      if (stale && !p.sample) h += '<div class="notice warn">Saathi ki update purani hai. Unse taaza code maango, tab nambar bilkul sahi honge.</div>';
      h += '<section class="card"><b class="head">Ek doosre ko yaad dilao</b><div class="stack" style="margin-top:12px">' +
        '<a class="btn block" target="_blank" rel="noopener" href="' + P.waLink(msgs.remind()) + '">' + svg('send') + 'Yaad dilao (WhatsApp)</a>' +
        (p.todayN >= p.goal ? '<a class="btn block soft" target="_blank" rel="noopener" href="' + P.waLink(msgs.cheer()) + '">Shabash bhejo</a>' : '') +
        '<a class="btn block soft" target="_blank" rel="noopener" href="' + P.waLink(msgs.update(code)) + '">Meri taaza update bhejo</a>' +
        '<button class="btn block ghost" data-act="partner-update">Saathi ka naya code lagao</button>' +
        '<button class="undo" data-act="partner-remove" style="justify-self:center">Saathi hatao</button></div></section>';
    } else {
      h += '<section class="card lilac" style="text-align:center"><p class="script" style="font-size:2rem;line-height:1.2">Akele nahi, saath chalo</p><p class="soft" style="font-size:1.0625rem;margin-top:4px">Ek saathi jodo. Dono ka streak, hafte ki ayat aur challenge ek jagah. Bhool jao to WhatsApp par yaad dilao.</p></section>';
    }
    var inviteMsg = P.messages({ name: ST.profile.name }, { name: 'Saathi', streak: 0 }).invite(code, appUrl());
    h += '<section class="card"><b class="head">Mera code</b><p class="tiny" style="margin:4px 0 10px">Yeh code tumhara naam, streak aur ayat ki ginti rakhta hai. Aur kuch nahi.</p><code class="code" id="my-code">' + esc(code) + '</code><div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn sm ink" data-act="copy-code">' + svg('copy') + 'Copy</button><a class="btn sm" target="_blank" rel="noopener" href="' + P.waLink(inviteMsg) + '">' + svg('send') + 'WhatsApp par bhejo</a></div></section>';
    if (!p) {
      h += '<section class="card"><b class="head">Saathi ka code lagao</b><div class="field" style="margin-top:10px"><textarea id="pc-in" rows="3" placeholder="Saathi ka message ya SBQ1... code yahan paste karo"></textarea></div><p class="notice warn" id="pc-err" hidden style="margin-top:10px"></p><div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn" data-act="partner-add">Saathi jodo</button><button class="btn ghost" data-act="partner-sample">Sample saathi se try karo</button></div><p class="tiny" style="margin-top:8px">Sample saathi sirf dekhne ke liye hai. Woh asli insaan nahi.</p></section>';
    }
    return h;
  }

  function meter(label, v, target, cls) { var p = Math.min(100, v / target * 100); return '<div class="meter ' + (cls || '') + '"><div class="top"><span>' + esc(label) + '</span><span class="num">' + num(v) + ' / ' + num(target) + '</span></div><div class="tr"><i style="width:' + p.toFixed(1) + '%"></i></div></div>'; }
  function vChallenges() {
    var t = today(), p = ST.partner, h = '';
    h += '<section class="motto"><svg class="mark" viewBox="-22 -22 44 44"><path d="' + STAR20 + '"/></svg><span class="ar" lang="ar">' + esc(Q.display(motto())) + '</span><p class="script">Compete in righteousness</p><p>Neki mein ek doosre se aage barho. Al-Baqarah 2:148</p></section>';
    h += '<div class="sec-h"><h2>Meri challenges</h2></div>';
    if (!ST.challenges.length) h += '<p class="notice">Abhi koi challenge nahi. Neeche se ek chunn lo.</p>';
    ST.challenges.forEach(function (c) {
      var pg = S.progress(ST, c, t, Q.range), pv = p && p.ch ? p.ch[c.key] : undefined, M = S.METRICS[c.metric];
      h += '<article class="ch' + (pg.done ? ' done' : '') + '"><div class="row between"><h3>' + esc(c.title) + '</h3>' + (pg.done ? '<span class="tag g">Mukammal</span>' : pg.over ? '<span class="tag">Khatam</span>' : '<span class="tag">' + pg.daysLeft + ' din baqi</span>') + '</div><p class="tiny">' + esc(c.en) + (c.duo ? ' · saathi ke saath' : '') + '</p>' +
        meter('Tum · ' + M.label, pg.value, c.target) + (c.duo && p ? (pv === undefined ? '<p class="tiny">' + esc(p.name) + ' ne yeh challenge abhi nahi chuna.</p>' : meter(p.name + (p.sample ? ' (sample)' : ''), pv, c.target, 'them') + '<p class="tiny">' + (pg.value > pv ? 'Tum aage ho. Allah qubool kare.' : pg.value < pv ? p.name + ' aage hai. Ek qadam aur barho.' : 'Barabar ka muqabla!') + '</p>') : '') +
        '<div><button class="undo" data-act="ch-remove" data-key="' + esc(c.key) + '">Hatao</button></div></article>';
    });
    h += '<div class="sec-h"><h2>Nayi challenge</h2></div><label class="toggle card" style="padding:12px 16px"><span>Saathi ke saath (code mein shamil)</span><input type="checkbox" id="ch-duo"' + (p || true ? ' checked' : '') + '></label><div class="presets">' +
      S.PRESETS.map(function (c) { return '<button class="preset" data-act="ch-add" data-id="' + c.id + '"><b>' + esc(c.title) + '</b><span>' + esc(c.en) + '</span><em>SHURU KARO</em></button>'; }).join('') + '</div>';
    h += '<section class="card"><b class="head">Apni challenge banao</b><div class="grid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px"><div class="field" style="grid-column:1/-1"><label for="cc-metric">Kya ginna hai</label><select id="cc-metric">' + Object.keys(S.METRICS).map(function (k) { return '<option value="' + k + '">' + S.METRICS[k].long + '</option>'; }).join('') + '</select></div><div class="field"><label for="cc-target">Hadaf</label><input type="number" id="cc-target" min="1" max="6236" value="30"></div><div class="field"><label for="cc-days">Kitne din</label><input type="number" id="cc-days" min="1" max="60" value="7"></div></div><p class="tiny" style="margin-top:8px">Saathi ke saath muqabla ke liye dono ek jaisi challenge (same hadaf aur din) chunein.</p><button class="btn block" style="margin-top:12px" data-act="ch-custom">Challenge shuru karo</button></section>';
    return h;
  }

  /* ---------- SALAH ---------- */
  function vSalah() {
    var t = today(), n = nowMin(), pt = prayers(t), a = S.salahDay(ST, t), nx = nextPrayer(t, n), R = ram();
    var h = '<div class="sec-h"><h2>Salah</h2><span class="tiny">' + esc(CITY().name) + ' · ' + fmtDay(t) + '</span></div>';
    h += '<section class="next-p">' + skyArt('s') + '<span class="eyebrow" style="color:inherit;opacity:.75">Agli namaz</span><p class="big num" style="margin-top:6px">' + fmtTime(nx.t) + '</p><h2>' + nx.name + ' · ' + nx.left + ' baqi</h2></section>';
    h += '<div class="stack">' + PNAMES.map(function (pn, i) {
      return '<div class="prow' + (nx.i === i && nx.t === pt[pn[1]] ? ' next' : '') + '"><span class="pico"><svg viewBox="0 0 24 24">' + ['<path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 5v3M5 9l2 2M19 9l-2 2"/>', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', '<circle cx="12" cy="13" r="3.5"/><path d="M12 5v2M4 13h2M18 13h2M6.3 7.3l1.4 1.4M17.7 7.3l-1.4 1.4M3 20h18"/>', '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 8V5M12 5l-2 2M12 5l2 2"/>', '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'][i] + '</svg></span><div><div class="nm">' + pn[0] + '</div><div class="tm num">' + fmtTime(pt[pn[1]]) + '</div></div><button class="tick" data-act="salah" data-i="' + i + '" aria-pressed="' + !!a[i] + '" aria-label="' + pn[0] + ' parh li"><svg viewBox="0 0 24 24">' + ICON.check + '</svg></button></div>';
    }).join('') + '</div>';
    h += '<section class="card"><div class="row between"><b class="head">Is hafte</b><span class="tiny">' + S.salahStreak(ST, t) + ' din panj waqt streak</span></div><div class="wk" style="margin-top:12px">' + S.salahWeek(ST, t).map(function (d) { return '<div class="d' + (d.date === t ? ' today' : '') + '"><span>' + fmtDay(d.date).slice(0, 3).toUpperCase() + '</span><span class="dots">' + d.a.map(function (x) { return '<i class="' + (x ? 'on' : '') + '"></i>'; }).join('') + '</span></div>'; }).join('') + '</div></section>';
    if (R.inR || R.demo) {
      var fasts = Array.apply(null, Array(30)).map(function (_, i) { var d = S.shift(ST.profile.rstart, i); return '<i class="' + (ST.fasts[d] ? 'on' : '') + (R.rday === i + 1 ? ' now' : '') + '" title="Din ' + (i + 1) + '"></i>'; }).join('');
      h += '<section class="card"><div class="row between"><b class="head">Rozay</b><span class="tiny num">' + Object.keys(ST.fasts).length + ' / 30</span></div><label class="toggle"><span>Aaj ka rozah rakha</span><input type="checkbox" id="fast-today"' + (ST.fasts[t] ? ' checked' : '') + '></label><div class="fastdots">' + fasts + '</div><p class="tiny" style="margin-top:8px">Sehri khatam ' + fmtTime(pt.fajr - 10) + ' · Iftar ' + fmtTime(pt.maghrib) + '</p></section>';
    }
    h += '<section class="card"><label class="toggle"><span><b>Namaz ke waqt reminder</b><br><span class="tiny">App khuli ho to notification aayegi</span></span><input type="checkbox" id="salah-remind"' + (ST.profile.salahRemind ? ' checked' : '') + '></label></section>';
    h += '<p class="tiny">Waqt ' + esc(METHODS[CITY().method].name) + ' ke hisaab se hisaab kiye gaye hain. Apni masjid ka timetable bhi dekh lo.</p>';
    return h;
  }

  /* ---------- TADABBUR ---------- */
  function currentCard() {
    if (UI.tc) return UI.tc;
    return (UI.tc = UI.mood ? C.CARDS.filter(function (c) { return c.m.indexOf(UI.mood) >= 0; })[0] : dailyCard());
  }
  function vTadabbur() {
    var c = currentCard(), a = Q.at(Q.idx(c.ref[0], c.ref[1])), mood = C.MOODS.filter(function (m) { return m.id === UI.mood; })[0];
    var h = '<div><h1 class="tb-title">Tadabbur</h1><p class="soft" style="font-size:1.0625rem;color:var(--muted);margin-top:4px">Ayah ke saath ruk kar socho. Aaj dil mein kya hai?</p></div>';
    h += '<div class="scroller" role="group" aria-label="Mood"><button class="chip" data-act="mood" data-m="" aria-pressed="' + !UI.mood + '">Aaj ka card</button>' + C.MOODS.map(function (m) { return '<button class="chip" data-act="mood" data-m="' + m.id + '" aria-pressed="' + (UI.mood === m.id) + '">' + m.ur + '</button>'; }).join('') + '</div>';
    h += '<section class="tcard"><svg class="mark" viewBox="-22 -22 44 44"><path d="' + STAR20 + '"/></svg><div class="ref"><span class="label" style="font-size:1.1rem">' + esc(a.surah.tr) + ' ' + a.s + ':' + a.a + '</span><span class="tag">' + (mood ? mood.ur : 'Aaj ka card') + '</span></div><p class="ar" lang="ar" dir="rtl">' + arHtml(a.idx, a.ar) + '</p><p class="ur-t" lang="ur" dir="rtl">' + esc(a.ur) + '</p><p class="en-t">' + esc(a.en) + '</p>' +
      '<div class="tq"><p class="q">' + esc(c.ur) + '</p><p class="e">' + esc(c.en) + '</p></div></section>';
    h += '<section class="card"><div class="field"><label for="tb-text">Meri tadabbur</label><textarea id="tb-text" rows="4" placeholder="Is ayah ne dil mein kya kaha? Ek do line likh do."></textarea></div><div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn" data-act="tb-save">Save karo</button><button class="btn soft" data-act="tb-next">Doosra card</button><button class="btn ghost sm" data-act="open-ayah" data-idx="' + a.idx + '">Surah mein parho</button><button class="btn ghost sm" data-act="tb-copy">' + svg('copy') + 'Copy</button></div></section>';
    h += '<div class="sec-h"><h2>Meri tadabbur ki diary</h2><span class="tiny">' + ST.journal.length + ' entries</span></div>';
    h += ST.journal.length ? ST.journal.map(function (e) { return '<article class="jr"><div class="meta"><span>' + esc(e.ref) + '</span><span>' + fmtDay(e.date) + '</span></div><p>' + esc(e.text) + '</p><p class="q">' + esc(e.q) + '</p><button class="undo" data-act="tb-del" data-id="' + e.id + '">Hatao</button></article>'; }).join('') : '<p class="notice">Abhi koi entry nahi. Upar apni pehli tadabbur likho. Yeh sirf tumhare phone mein rehti hai.</p>';
    return h;
  }
  function pickCard() {
    var pool = UI.mood ? C.CARDS.filter(function (c) { return c.m.indexOf(UI.mood) >= 0; }) : C.CARDS;
    if (pool.length < 2) { UI.tc = pool[0]; return; }
    var nx; do { nx = pool[Math.floor(Math.random() * pool.length)]; } while (nx === UI.tc); UI.tc = nx;
  }

  /* ---------- HIFAZAT (protecting hasanaat) and KABAIR ---------- */
  function refBtn(r, label) {
    var a = Q.at(Q.idx(r[0], r[1]));
    return '<button data-act="open-ayah" data-idx="' + a.idx + '">' + esc(label || (a.surah.tr + ' ' + a.s + ':' + a.a)) + '</button>';
  }
  function vHifazat() {
    var h = '<div class="row between"><button class="btn sm ghost" data-act="goto" data-tab="home">' + svg('back') + 'Wapas</button></div>';
    h += '<div class="seg" role="group" aria-label="Hifazat ya Kabair"><button data-act="hf" data-v="guard" aria-pressed="' + (UI.hf === 'guard') + '">Hifazat</button><button data-act="hf" data-v="kabair" aria-pressed="' + (UI.hf === 'kabair') + '">Kabair gunah</button></div>';
    return h + (UI.hf === 'kabair' ? vKabair() : vGuard());
  }
  function vGuard() {
    var t = today(), g = S.guardDay(ST, t), HF = C.HIFAZAT, IS = C.ISTIGHFAR, done = g.k.filter(Boolean).length, p = Math.min(100, g.i / IS.target * 100);
    var h = '<section class="card lilac"><p class="script" style="font-size:2rem;line-height:1.15">Neki sambhal kar rakho</p><p style="margin-top:6px">' + esc(HF.intro) + '</p></section>';
    h += '<section class="card"><div class="row between"><b class="head">Aaj ka istighfar</b><span class="tiny">hadaf ' + IS.target + '</span></div><div class="counter" style="margin-top:12px"><b class="big num">' + g.i + '</b><div><p class="ar" lang="ar" style="font:400 1.6rem/1.5 var(--f-ar);text-align:right">' + IS.ar + '</p><div class="journey" style="margin-top:6px"><i style="width:' + p.toFixed(1) + '%"></i></div></div><button class="plus" data-act="ist" data-d="1" aria-label="Astaghfirullah ek baar">+</button></div>' +
      '<p class="tiny" style="margin-top:10px">' + esc(IS.en) + '. ' + esc(IS.src) + '</p>' + (g.i ? '<button class="undo" data-act="ist" data-d="-1">Ek kam karo</button>' : '') + '</section>';
    h += '<section class="card"><div class="row between"><b class="head">Aaj ka muhasaba</b><span class="tag' + (done === C.GUARD.length ? ' g' : '') + '">' + done + '/' + C.GUARD.length + '</span></div><p class="tiny" style="margin:4px 0 6px">Sone se pehle sachchai se tick karo. ' + S.guardStreak(ST, t) + ' din se lagataar.</p>' +
      C.GUARD.map(function (x, i) { return '<div class="guard-row"><div><b>' + x.ur + '</b><span>' + x.d + '</span></div><button class="tick" data-act="guard" data-i="' + i + '" aria-pressed="' + !!g.k[i] + '" aria-label="' + esc(x.ur) + '"><svg viewBox="0 0 24 24">' + ICON.check + '</svg></button></div>'; }).join('') + '</section>';
    h += '<section class="card" style="background:#1E1630;color:#F6F0E4;border-color:transparent"><span class="eyebrow" style="color:#F6BE4F">Hadees</span><p class="head" style="font-size:1.25rem;margin-top:4px;color:#F6F0E4">' + HF.muflis.ur + '</p><p style="margin-top:8px;font-size:.9rem">' + esc(HF.muflis.en) + '</p><p class="tiny" style="margin-top:8px;color:#CDBFE8">' + HF.muflis.src + '</p></section>';
    var TH = HF.thawban;
    h += '<section class="card" style="background:#1E1630;color:#F6F0E4;border-color:transparent"><span class="eyebrow" style="color:#F6BE4F">Hadees</span><p class="head" style="font-size:1.25rem;margin-top:4px;color:#F6F0E4">' + TH.ur + '</p><p style="margin-top:8px;font-size:.9rem">' + esc(TH.en) + '</p><p style="margin-top:10px;font-size:.9rem;color:#F6BE4F"><b>' + TH.lesson + '</b></p><p class="tiny" style="margin-top:8px;color:#CDBFE8">' + TH.src + '</p></section>';
    h += '<section class="card"><b class="head">Hasanaat bachane ke usool</b>' + HF.rules.map(function (r) {
      var btns = r.ref ? '<div class="kb" style="padding:6px 0 0;border:0"><div class="refs">' + refBtn(r.ref) + (r.more ? refBtn(r.more) : '') + '</div></div>' : '';
      return '<div class="rule"><b>' + r.ur + '</b><p>' + esc(r.en) + '</p>' + (r.src ? '<p class="src">' + esc(r.src) + '</p>' : '') + btns + '</div>'; }).join('') + '</section>';
    h += '<section class="card peach"><b class="head">Gunah ho jaye to tawbah ke 4 qadam</b><ol style="margin:10px 0 0;padding-left:20px;display:grid;gap:6px">' + HF.tawbah.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol><div style="margin-top:12px"><button class="btn sm ink" data-act="hf" data-v="kabair">Kabair gunahon ki list</button></div></section>';
    return h;
  }
  function vKabair() {
    var K = C.KABAIR, a = Q.at(Q.idx(K.ref[0], K.ref[1]));
    var h = '<section class="verse-hero"><div class="ref">AN-NISA 4:31</div><span class="ar" lang="ar" dir="rtl">' + arHtml(a.idx, a.ar) + '</span><p class="ur-t" lang="ur" dir="rtl">' + esc(a.ur) + '</p><p class="en-t">' + esc(a.en) + '</p></section>';
    h += '<section class="card"><b class="head">Kabair gunahon ki list</b><p class="tiny" style="margin-top:6px">' + esc(K.note) + '</p></section><section class="card">';
    h += K.items.map(function (x, i) {
      return '<div class="kb"><span class="no">' + pad2(i + 1) + '</span><h3>' + x.ur + '</h3><div class="en">' + esc(x.en) + '</div><div class="refs">' + x.refs.map(function (r) { return refBtn(r); }).join('') + '</div>' + (x.src ? '<div class="src">' + esc(x.src) + '</div>' : '') + '</div>'; }).join('');
    h += '</section><section class="card peach"><b class="head">Bachna aur lautna</b><p style="margin-top:6px">Allah ne wada kiya hai ke kabair se bachne walon ke chhote gunah maaf kar dega. Agar gunah ho jaye to tawbah ka darwaza khula hai.</p><div class="row" style="flex-wrap:wrap;margin-top:12px"><button class="btn sm ink" data-act="open-ayah" data-idx="' + Q.idx(39, 53) + '">Az-Zumar 39:53</button><button class="btn sm ghost" data-act="open-ayah" data-idx="' + Q.idx(25, 70) + '">Al-Furqan 25:70</button><button class="btn sm ghost" data-act="hf" data-v="guard">Hifazat ka muhasaba</button></div></section>';
    return h;
  }

  /* ---------- sheets ---------- */
  function openSheet(html) {
    var was = sheetOpen(), l = $('#layer'); l.innerHTML = '';
    if (!was) { try { history.pushState(Object.assign(snap(), { k: nkey(snap()), sheet: 1 }), '', location.hash); } catch (e) {} } l.innerHTML = '<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true">' + html + '</div></div>';
    var f = $('input,textarea,button.btn', l); if (f && !('ontouchstart' in window)) f.focus();
  }
  function closeSheet() {
    var was = sheetOpen(); $('#layer').innerHTML = '';
    if (was && history.state && history.state.sheet) { pendingBack = true; try { history.back(); } catch (e) { pendingBack = false; } }
  }
  var sheetOpen = function () { return !!$('#layer .sheet'); };

  function sheetSettings() {
    var p = ST.profile, perm = permState();
    var goals = [1, 3, 5, 10, 20].map(function (g) { return '<button class="chip" data-act="goal" data-g="' + g + '" aria-pressed="' + (p.goal === g) + '">' + g + (g === 1 ? ' ayah' : ' ayat') + '</button>'; }).join('');
    var themes = [['auto', 'Auto'], ['light', 'Din'], ['dark', 'Raat']].map(function (x) { return '<button class="chip" data-act="theme" data-v="' + x[0] + '" aria-pressed="' + (p.theme === x[0]) + '">' + x[1] + '</button>'; }).join('');
    openSheet('<div class="grab"></div><div class="row between"><h2>Settings</h2><button class="btn sm ghost" data-act="sheet-close">Band</button></div>' +
      '<section><h3>Tum</h3><div class="field"><label for="st-name">Naam</label><input type="text" id="st-name" maxlength="24" value="' + esc(p.name) + '" placeholder="Saathi ko yeh naam nazar aayega"></div><div class="field"><span class="lab">Roz ka hadaf</span><div class="chips">' + goals + '</div><p class="tiny">Ek ayah bhi kaafi hai. Aadat pehle, raftaar baad mein.</p></div></section>' +
      '<section><h3>Reminder</h3><label class="toggle"><span>Roz ki ayah ka reminder</span><input type="checkbox" id="st-remind"' + (p.remind ? ' checked' : '') + '></label><div class="field"><label for="st-time">Waqt</label><input type="time" id="st-time" value="' + esc(p.remindTime) + '"></div>' +
      '<button class="btn soft block" data-act="perm">' + (perm === 'granted' ? 'Notifications on hain' : perm === 'denied' ? 'Notifications block hain (browser settings mein kholo)' : 'Notifications allow karo') + '</button>' +
      '<div class="notice">Browser notification tab aati hai jab app khuli ho ya phone par install ho. Hamesha bajne wale reminder ke liye calendar mein daal do.</div>' +
      '<div class="row" style="flex-wrap:wrap"><a class="btn sm" target="_blank" rel="noopener" href="' + gcalUrl() + '">Google Calendar mein daalo</a><button class="btn sm ghost" data-act="ics">.ics file</button></div></section>' +
      '<section><h3>Parhne ka andaaz</h3><label class="toggle"><span>Urdu tarjuma</span><input type="checkbox" id="st-ur"' + (p.showUr ? ' checked' : '') + '></label><label class="toggle"><span>English translation</span><input type="checkbox" id="st-en"' + (p.showEn ? ' checked' : '') + '></label><label class="toggle"><span>Tajweed ke rang</span><input type="checkbox" id="st-tj"' + (p.tajweed !== false ? ' checked' : '') + '></label><div class="field"><span class="lab">Arabic script</span><div class="chips"><button class="chip" data-act="script" data-v="uthmani" aria-pressed="' + (p.script !== 'indopak') + '">Uthmani</button><button class="chip" data-act="script" data-v="indopak" aria-pressed="' + (p.script === 'indopak') + '">IndoPak (QUL)</button></div><p class="tiny">Script: Uthmani ya IndoPak Nastaleeq (QUL). Tajweed rang sirf Uthmani par hain.</p><div class="field"><span class="lab">Font (Uthmani)</span><div class="chips"><button class="chip" data-act="arfont" data-v="amiri" aria-pressed="' + (p.arFont !== 'qalam') + '">Amiri Quran</button><button class="chip" data-act="arfont" data-v="qalam" aria-pressed="' + (p.arFont === 'qalam') + '">Al Qalam</button></div><p class="tiny">Amiri Quran mein madd ke nishan zyada wazeh hain.</p></div></div><div class="field"><span class="lab">Theme</span><div class="chips">' + themes + '</div></div></section>' +
      '<section><h3>Shehar aur Ramadan</h3><div class="field"><label for="st-city">Shehar (namaz ke waqt)</label><select id="st-city">' + CITIES.map(function (c) { return '<option value="' + c.id + '"' + (c.id === p.city ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="st-rstart">Ramadan ka pehla din</label><input type="date" id="st-rstart" value="' + esc(p.rstart) + '"><p class="tiny">Chaand dekhne par depend karta hai. Mutawaqqa 8 ya 9 Feb 2027. Elaan ke baad badal do.</p></div>' +
      '<div class="field"><span class="lab">Ramadan preview (demo)</span><div class="stepper"><button data-act="demo-step" data-d="-1" aria-label="Pichla din">−</button><b class="num" id="demo-v">' + (p.demoDay || 'Off') + '</b><button data-act="demo-step" data-d="1" aria-label="Agla din">+</button></div><p class="tiny">Ramadan ke kisi bhi din ka nazara dekhne ke liye. 0 ya Off par asli taareekh.</p></div></section>' +
      '<section><h3>Quran.ai MCP</h3><p class="tiny">Translation aur tafsir Quran Foundation ke quran.ai MCP server (mcp.quran.ai) se aate hain. Server na mile to app apni offline copy dikhati hai.</p><button class="btn soft block" data-act="mcp-test">Connection test karo</button><p class="tiny" id="mcp-test-out" style="margin-top:8px">' + mcpTestText() + '</p></section>' +
      '<section><h3>Data</h3><button class="btn soft block" data-act="sample">Sample progress bharo (demo)</button><button class="btn ghost block" data-act="reset" id="reset-btn">Saara data mita do</button><button class="btn ghost block" data-act="about">Data aur credits</button></section>');
  }
  function sheetOnboard() {
    var goals = [1, 3, 5, 10].map(function (g) { return '<button class="chip" data-act="goal" data-g="' + g + '" aria-pressed="' + (ST.profile.goal === g) + '">' + g + (g === 1 ? ' ayah' : ' ayat') + '</button>'; }).join('');
    openSheet('<div class="grab"></div><p class="script" style="font-size:2.4rem;line-height:1.15">Assalamu alaikum</p><h2 style="margin-top:6px">Ek ayah roz. Yehi aadat hai.</h2><p class="soft" style="font-size:1.0625rem;color:var(--muted);margin-top:6px">Sabaq tumhe roz Quran parhne ki yaad dilata hai, tarjume ke saath, saathi ke saath.</p>' +
      '<section style="border:0"><div class="field"><label for="ob-name">Tumhara naam</label><input type="text" id="ob-name" maxlength="24" placeholder="Naam likho"></div><div class="field"><span class="lab">Roz kitni ayat?</span><div class="chips">' + goals + '</div></div><div class="field"><label for="ob-time">Reminder ka waqt</label><input type="time" id="ob-time" value="' + esc(ST.profile.remindTime) + '"></div></section>' +
      '<button class="btn block" data-act="ob-go">Shuru karo</button><button class="undo" style="display:block;margin:8px auto 0" data-act="ob-skip">Baad mein</button>');
  }
  function paras(t) { return String(t).replace(/<[^>]+>/g, '').split(/\n+/).filter(function (x) { return x.trim(); }).map(function (x) { return '<p>' + esc(x.trim()) + '</p>'; }).join(''); }
  function sheetTafsir(idx, ed) {
    var a = Q.at(idx); ed = ed || UI.tfEd || QMCP.TAFSIR[0][0]; UI.tfEd = ed; UI.tf = idx;
    var chips = QMCP.TAFSIR.map(function (t) { return '<button class="chip" data-act="tf-ed" data-ed="' + t[0] + '" aria-pressed="' + (t[0] === ed) + '">' + esc(t[1]) + '</button>'; }).join('');
    openSheet('<div class="grab"></div><div class="row between"><h2>Tafsir</h2><button class="btn sm ghost" data-act="sheet-close">Band</button></div><p class="label" style="margin:4px 0 8px">' + esc(a.surah.tr) + ' ' + a.s + ':' + a.a + '</p><p class="ar-t" lang="ar" dir="rtl" style="font-size:1.5rem;line-height:2.1">' + arHtml(idx, a.ar) + '</p><div class="chips tf-chips">' + chips + '</div><div class="tf-body" id="tf-body"></div><p class="tiny" style="margin-top:12px">Tafsir quran.ai MCP (Quran Foundation) se aati hai. Yeh mufassir ki raaye hai, Quran ka text nahi. Gehri samajh ke liye kisi aalim se poochho.</p>');
    tfFill(idx, ed);
  }
  function tfFill(idx, ed) {
    var a = Q.at(idx), body = $('#tf-body'), tok = UI.tfTok = (UI.tfTok || 0) + 1; if (!body) return;
    body.innerHTML = '<p class="tiny skeleton" style="padding:14px;border-radius:12px">Tafsir load ho rahi hai…</p>';
    QMCP.tafsir(a.s, a.a, ed).then(function (list) {
      if (tok !== UI.tfTok || !$('#tf-body')) return;
      $('#tf-body').innerHTML = list.length ? list.map(function (e) { return '<div class="tf-entry"><span class="eyebrow">' + esc(e.range || '') + '</span>' + paras(e.text) + (e.url && /^https:\/\//.test(e.url) ? '<p><a href="' + esc(e.url) + '" target="_blank" rel="noopener">Source</a></p>' : '') + '</div>'; }).join('') : '<p class="tiny">Is tafsir mein is ayah ke liye alag entry nahi mili. Doosri tafsir try karo.</p>';
    }, function (err) {
      if (tok !== UI.tfTok || !$('#tf-body')) return;
      $('#tf-body').innerHTML = '<div class="notice">Tafsir abhi load nahi ho saki (' + esc(err && err.message || 'network') + '). Internet check karke dobara koshish karo.</div><button class="btn sm soft" data-act="tf-retry">Dobara koshish</button>';
    });
  }
  function sheetMSearch() {
    openSheet('<div class="grab"></div><div class="row between"><h2>Mazmoon se ayat</h2><button class="btn sm ghost" data-act="sheet-close">Band</button></div><p class="tiny" style="margin:6px 0 10px">Koi bhi mazmoon likho, jaise <i>patience</i>, <i>mercy</i>, <i>parents</i>, <i>sabr</i>. quran.ai MCP maani ke hisaab se ayat dhoondta hai.</p><div class="search">' + svg('search') + '<input type="text" id="ms-q" placeholder="Mazmoon likho" autocomplete="off" aria-label="Ayat search"></div><button class="btn block" data-act="ms-go" style="margin:10px 0">Dhoondo</button><div id="ms-out"></div>');
  }
  function msGo() {
    var q = ($('#ms-q') || {}).value, out = $('#ms-out'); q = (q || '').trim(); if (!out || q.length < 2) return;
    out.innerHTML = '<p class="tiny skeleton" style="padding:14px;border-radius:12px">Dhoond raha hoon…</p>';
    QMCP.search(q).then(function (list) {
      list = list.filter(function (x) { return x.s >= 1 && x.s <= 114 && x.a >= 1 && x.a <= Q.surahs[x.s - 1].v.length; });
      if (!$('#ms-out')) return;
      $('#ms-out').innerHTML = list.length ? list.slice(0, 12).map(function (x) {
        var idx = Q.idx(x.s, x.a), b = Q.at(idx);
        return '<button class="ms-item" data-act="ms-open" data-idx="' + idx + '"><span class="label">' + esc(b.surah.tr) + ' ' + x.s + ':' + x.a + '</span><span class="en-t">' + esc(x.text) + '</span></button>';
      }).join('') : '<p class="tiny">Koi ayat nahi mili. Dusra lafz try karo.</p>';
    }, function (err) {
      if ($('#ms-out')) $('#ms-out').innerHTML = '<div class="notice">Search abhi nahi ho saki (' + esc(err && err.message || 'network') + '). Yeh feature quran.ai MCP se internet par chalta hai.</div>';
    });
  }
  function sheetLegend() {
    openSheet('<div class="grab"></div><div class="row between"><h2>Tajweed ke rang</h2><button class="btn sm ghost" data-act="sheet-close">Band</button></div><p class="tiny" style="margin-top:6px">Har rule ka apna alag rang hai. Chhota madd neela hai. Bara madd narangi aur uske neeche ek line, aur sab se bara madd (6 harakat) surkh aur do lines.</p><div class="legend">' +
      Tajweed.LEGEND.map(function (x) { return '<div class="lg"><span class="sw tj tj-' + x[0] + '" lang="ar">' + esc(Tajweed.sample(x[0], function (i) { return Q.display(Q.at(i).ar); })) + '</span><div><b><i class="dot" style="background:var(--tj-' + x[0] + ')"></i>' + x[1] + '</b><span class="d">' + x[2] + '</span></div></div>'; }).join('') + '</div><p class="tiny" style="margin-top:12px">Rang quran.com ke tajweed data (ISC) se hain. Yeh seekhne mein madad ke liye hain. Tajweed kisi qari ya ustaad se seekho.</p>');
  }
  function sheetAbout() {
    openSheet('<div class="grab"></div><div class="row between"><h2>Data aur credits</h2><button class="btn sm ghost" data-act="sheet-close">Band</button></div><section><h3>Hasanaat</h3><p>' + esc(C.HASANAAT_NOTE) + '</p></section><section><h3>Quran text</h3><p class="tiny" style="font-size:.8125rem">Arabic: Uthmani text from the Noble Qur’an Encyclopedia (quranenc.com). English: Saheeh International. Urdu: Maulana Muhammad Junagarhi. Both translations via Tanzil.net. Packaged as JSON by quran-json (CC BY-SA 4.0). IndoPak Nastaleeq script: Quranic Universal Library (QUL) by Tarteel, shown in the Al Qalam Quran Majeed font. When online, translations and tafsir are fetched live from the quran.ai MCP server of the Quran Foundation (mcp.quran.ai); tafsir editions: Maarif-ul-Quran, Ibn Kathir, Tazkirul Quran. Letter shapes follow the Indo-Pak style of the Al Qalam Quran Majeed font, which writes the open dammatan as the usual dammatan.</p></section><section><h3>Namaz ke waqt</h3><p class="tiny" style="font-size:.8125rem">Hisaab ' + esc(METHODS[CITY().method].name) + ' method se app ke andar kiya jata hai. Masjid ke timetable se kuch minute ka farq ho sakta hai.</p></section><section><h3>Note</h3><p class="tiny" style="font-size:.8125rem">Tadabbur ke sawal sochne ke liye hain, tafseer nahi. Maani ki gehri samajh ke liye kisi aalim se poochho.</p></section>');
  }

  /* ---------- render ---------- */
  var VIEWS = { home: vHome, read: vRead, saathi: vSaathi, salah: vSalah, tadabbur: vTadabbur, hifazat: vHifazat };
  function chip() { var s = S.streak(ST, today()); $('#streak-chip').innerHTML = starSvg('') + s.current; $('#streak-chip').title = s.current + ' din ka streak'; }
  function renderTabs() {
    var el = $('#tabs'), idx = -1;
    TABS.forEach(function (t, i) { if (UI.tab === t[0]) idx = i; });
    if (!el.firstChild) el.innerHTML = TABS.map(function (t) { return '<button class="tab" data-act="tab" data-tab="' + t[0] + '">' + svg(t[2]) + '<span>' + t[1] + '</span></button>'; }).join('');
    $$('.tab', el).forEach(function (b, i) { if (i === idx) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    el.dataset.i = idx; el.style.setProperty('--i', Math.max(0, idx));
  }
  function applyPrefs() {
    var p = ST.profile, r = document.documentElement;
    if (p.theme === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', p.theme);
    r.style.setProperty('--read', p.size);
    r.setAttribute('data-arfont', p.arFont === 'qalam' ? 'qalam' : 'amiri'); Q.openTanween = p.arFont !== 'qalam';
    var ip = p.script === 'indopak'; r.setAttribute('data-script', ip ? 'indopak' : 'uthmani');
    if (ip && !Q.indopak) { Q.script = 'uthmani'; Q.loadIndopak('data/indopak.json').then(function () { if (ST.profile.script === 'indopak') { Q.script = 'indopak'; if (Q.ready) render(true); } }, function () { toast('IndoPak script load nahi hui. Internet check karo.'); }); }
    else Q.script = ip ? 'indopak' : 'uthmani';
  }
  function render(keepScroll) {
    var y = window.scrollY;
    $('#view').innerHTML = Q.ready ? VIEWS[UI.tab]() : '<div class="card skeleton" style="text-align:center;padding:40px 18px"><p class="head">Quran load ho raha hai…</p><p class="tiny">Pehli baar thora waqt lagta hai. Uske baad app offline bhi chalegi.</p></div>';
    renderTabs(); chip(); nav();
    if (keepScroll) window.scrollTo(0, y);
    if (UI.tab === 'read' && UI.reader && UI.reader.focus != null && !keepScroll) {
      var f = $('#ay-' + UI.reader.focus); if (f) setTimeout(function () { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
      UI.reader.focus = null;
    }
  }
  /* ---------- back button support (history) ---------- */
  function snap() { var r = UI.reader; return { tab: UI.tab, rd: r ? { n: r.n, from: r.from } : null, hf: UI.hf, sa: UI.sa }; }
  function nkey(o) { return o.tab + '|' + (o.tab === 'read' && o.rd ? o.rd.n + ':' + o.rd.from : '') + '|' + (o.tab === 'hifazat' ? o.hf : '') + (o.tab === 'saathi' ? o.sa : ''); }
  var pendingBack = false;
  function nav() {
    if (pendingBack) return;
    try {
      var o = snap(); o.k = nkey(o); var cur = history.state;
      if (!cur || !cur.k) history.replaceState(o, '', '#' + o.tab);
      else if (cur.k !== o.k) history.pushState(o, '', '#' + o.tab);
    } catch (e) {}
  }
  function onPop(e) {
    var st = e.state;
    if (pendingBack) { pendingBack = false; nav(); return; }
    if (sheetOpen()) { if (!ST.profile.onboarded) { try { history.pushState(Object.assign({}, st || snap(), { sheet: 1 }), '', location.hash); } catch (x) {} return; } $('#layer').innerHTML = ''; }
    if (st && st.tab && VIEWS[st.tab]) {
      UI.tab = st.tab; UI.reader = st.rd ? { n: st.rd.n, from: st.rd.from, focus: null } : null; if (st.hf) UI.hf = st.hf; if (st.sa) UI.sa = st.sa;
      render(false); window.scrollTo(0, 0); enter();
    } else applyHash();
  }
  var SEGS = { hifazat: ['guard', 'kabair'], saathi: ['partner', 'ch'] };
  function slideTo(tab, v, dir) {
    if (tab === 'hifazat') UI.hf = v; else UI.sa = v;
    render(false); window.scrollTo(0, 0);
    var el = $('#view'); el.classList.remove('slL', 'slR'); void el.offsetWidth; el.classList.add(dir > 0 ? 'slL' : 'slR');
    clearTimeout(slideTo.t); slideTo.t = setTimeout(function () { el.classList.remove('slL', 'slR'); }, 500);
  }
  function swipeInit() {
    var x0, y0, t0, ok = false;
    function blocked(el) {
      for (; el && el !== document.body; el = el.parentElement) {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true;
        if (el.scrollWidth > el.clientWidth + 4) { var ox = getComputedStyle(el).overflowX; if (ox === 'auto' || ox === 'scroll') return true; }
      }
      return false;
    }
    document.addEventListener('touchstart', function (e) {
      ok = e.touches.length === 1 && !sheetOpen() && !!SEGS[UI.tab] && !blocked(e.target);
      if (ok) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!ok) return; ok = false;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - t0 > 700) return;
      var list = SEGS[UI.tab], cur = UI.tab === 'hifazat' ? UI.hf : UI.sa, i = list.indexOf(cur), j = dx < 0 ? i + 1 : i - 1;
      if (j < 0 || j >= list.length) return;
      slideTo(UI.tab, list[j], dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  function enter() {
    var v = $('#view'); v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
    clearTimeout(enter.t); enter.t = setTimeout(function () { v.classList.remove('enter'); }, 1200);
    countUps();
  }
  function countUps() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('[data-count]').forEach(function (el) {
      var to = +el.dataset.count; if (!to) return; var t0 = performance.now(), dur = Math.min(1100, 400 + to * 0.02);
      (function f(n) { var p = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = num(Math.round(to * e)); if (p < 1) requestAnimationFrame(f); })(t0);
    });
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function go(tab, keep) {
    var changed = UI.tab !== tab; UI.tab = tab;
    render(false); if (changed || !keep) window.scrollTo(0, 0);
    if (changed) enter();
    if (UI.reader && UI.reader.focus != null) { var f = $('#ay-' + UI.reader.focus); if (f) setTimeout(function () { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); UI.reader.focus = null; }, 60); }
  }

  /* ---------- actions ---------- */
  var ACTS = {
    tab: function (el) { if (el.dataset.tab === 'read' && UI.tab === 'read') UI.reader = null; go(el.dataset.tab); },
    goto: function (el) { if (el.dataset.sa) UI.sa = el.dataset.sa; if (el.dataset.hf) UI.hf = el.dataset.hf; go(el.dataset.tab); },
    continue: function () { openReader(nextIdx()); },
    read: function (el) { doRead(+el.dataset.idx); },
    undo: function (el) { undoRead(+el.dataset.idx); },
    bookmark: function (el) {
      var i = +el.dataset.idx, k = ST.bookmarks.indexOf(i); if (k >= 0) ST.bookmarks.splice(k, 1); else ST.bookmarks.push(i); persist();
      el.setAttribute('aria-pressed', String(k < 0)); toast(k < 0 ? 'Bookmark ho gaya' : 'Bookmark hata diya');
    },
    'open-surah': function (el) { UI.reader = { n: +el.dataset.n, from: 1, focus: null }; go('read'); },
    'open-juz': function (el) { var i = Q.juzStart[+el.dataset.j - 1], a = Q.at(i); UI.reader = { n: a.s, from: a.a, focus: i }; go('read'); },
    'open-ayah': function (el) { openReader(+el.dataset.idx); },
    'reader-close': function () { UI.reader = null; render(false); window.scrollTo(0, 0); },
    'pg-next': function () { UI.reader.from += 20; render(false); window.scrollTo(0, 0); },
    'pg-prev': function () { UI.reader.from = Math.max(1, UI.reader.from - 20); render(false); window.scrollTo(0, 0); },
    'surah-next': function () { UI.reader = { n: UI.reader.n + 1, from: 1, focus: null }; render(false); window.scrollTo(0, 0); },
    'tog-ur': function () { ST.profile.showUr = !ST.profile.showUr; persist(); render(true); },
    'tog-en': function () { ST.profile.showEn = !ST.profile.showEn; persist(); render(true); },
    hf: function (el) { var d = SEGS.hifazat.indexOf(el.dataset.v) - SEGS.hifazat.indexOf(UI.hf); if (d) slideTo('hifazat', el.dataset.v, d); },
    ist: function (el) { var d = +el.dataset.d, n = S.addIstighfar(ST, today(), d); persist(); render(true); if (d > 0 && n === C.ISTIGHFAR.target) { burst($('.counter .plus')); toast('Mashallah, ' + n + ' istighfar mukammal.'); } },
    guard: function (el) { var on = S.toggleGuard(ST, today(), +el.dataset.i); persist(); render(true); if (on) burst($$('.guard-row .tick')[+el.dataset.i]); },
    'tog-tj': function () { ST.profile.tajweed = ST.profile.tajweed === false; persist(); render(true); },
    legend: function () { sheetLegend(); },
    tafsir: function (el) { sheetTafsir(+el.dataset.idx); },
    'tf-ed': function (el) { UI.tfEd = el.dataset.ed; $$('.tf-chips .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ed === UI.tfEd)); }); tfFill(UI.tf, UI.tfEd); },
    'tf-retry': function () { tfFill(UI.tf, UI.tfEd); },
    msearch: function () { sheetMSearch(); },
    play: function (el) { auToggle(+el.dataset.idx); },
    'play-surah': function () { var r = UI.reader; auStart(Q.idx(r.n, Math.min(r.from, Q.surahs[r.n - 1].v.length))); },
    'pl-toggle': function () { if (AU.a) { if (AU.a.paused) AU.a.play().catch(function () {}); else AU.a.pause(); } },
    'pl-next': function () { auStep(1); }, 'pl-prev': function () { auStep(-1); }, 'pl-stop': function () { auStop(); },
    qari: function () { sheetQari(); },
    'qari-set': function (el) { ST.profile.reciter = el.dataset.id; persist(); $$('[data-act=qari-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === ST.profile.reciter)); }); if (AU.idx != null) { var i = AU.idx; auStart(i); } auPaint(); },
    'ms-go': function () { msGo(); },
    'ms-open': function (el) { closeSheet(); openReader(+el.dataset.idx); },
    'mcp-test': function () { var o = $('#mcp-test-out'); if (o) o.textContent = 'Connecting…'; QMCP.test().then(mcpStatusPaint, mcpStatusPaint); },
    'tj-guide': function () { if (!ST.profile.tjSeen) { ST.profile.tjSeen = true; persist(); } },
    size: function (el) { ST.profile.size = Math.min(1.5, Math.max(.85, +(ST.profile.size + (+el.dataset.d) * .1).toFixed(2))); persist(); applyPrefs(); },
    sa: function (el) { var d = SEGS.saathi.indexOf(el.dataset.v) - SEGS.saathi.indexOf(UI.sa); if (d) slideTo('saathi', el.dataset.v, d); },
    'hasa-info': function () { sheetAbout(); },
    salah: function (el) { var t = today(), on = S.toggleSalah(ST, t, +el.dataset.i); persist(); render(true); if (on) { buzz(12); burst($$('.tick')[+el.dataset.i]); if (S.salahDay(ST, t).every(Boolean)) toast('Mashallah, aaj ki panj waqt namaz mukammal.'); } },
    mood: function (el) { UI.mood = el.dataset.m || null; UI.tc = null; render(true); },
    'tb-next': function () { pickCard(); render(true); },
    'tb-save': function () {
      var txt = ($('#tb-text').value || '').trim(); if (!txt) return toast('Pehle ek do line likh do.');
      var c = currentCard(), a = Q.at(Q.idx(c.ref[0], c.ref[1]));
      S.addJournal(ST, { ref: a.surah.tr + ' ' + a.s + ':' + a.a, q: c.ur, text: txt, date: today() }); persist(); render(true); toast('Diary mein save ho gaya.');
    },
    'tb-del': function (el) { S.removeJournal(ST, el.dataset.id); persist(); render(true); },
    'tb-copy': function () { var c = currentCard(), a = Q.at(Q.idx(c.ref[0], c.ref[1])); copyText(a.surah.tr + ' ' + a.s + ':' + a.a + '\n' + a.ar + '\n' + a.en + '\n\n' + c.ur + '\n' + c.en + '\n\nSabaq', 'Card copy ho gaya'); },
    'copy-code': function () { copyText(P.encode(mySnap()), 'Code copy ho gaya'); },
    'partner-add': function () {
      var v = P.decode($('#pc-in').value), er = $('#pc-err');
      if (!v) { er.hidden = false; er.textContent = 'Yeh Sabaq ka code nahi lagta. Poora message ya SBQ1 se shuru hone wala code paste karo.'; return; }
      if (v.id === ST.profile.id) { er.hidden = false; er.textContent = 'Yeh tumhara apna code hai. Saathi ka code chahiye.'; return; }
      ST.partner = v; persist(); render(false); toast(v.name + ' ab tumhare saathi hain.');
    },
    'partner-update': function () {
      openSheet('<div class="grab"></div><h2>Saathi ka naya code</h2><div class="field" style="margin-top:12px"><textarea id="pc-up" rows="4" placeholder="Naya code ya message paste karo"></textarea></div><p class="notice warn" id="pc-uerr" hidden style="margin-top:10px"></p><button class="btn block" style="margin-top:12px" data-act="partner-update-go">Update karo</button>');
    },
    'partner-update-go': function () {
      var v = P.decode($('#pc-up').value), er = $('#pc-uerr');
      if (!v || (ST.partner && v.id !== ST.partner.id)) { er.hidden = false; er.textContent = v ? 'Yeh kisi aur ka code hai.' : 'Code samajh nahi aaya.'; return; }
      ST.partner = v; persist(); closeSheet(); render(true); toast('Saathi ki update aa gayi.');
    },
    'partner-sample': function () {
      ST.partner = { id: 'sample', name: 'Ahmed', sample: true, ts: Date.now(), streak: 6, best: 9, todayN: 2, goal: 1, week: [1, 3, 2, 5, 1, 4, 2], hasanaat: 5820, unique: 148, ch: { 'days:7:7:': 5, 'ayat:100:7:': 64, 'hasanaat:10000:10:': 5820 } };
      persist(); render(false); toast('Sample saathi lag gaya. Yeh sirf demo hai.');
    },
    'partner-remove': function () { ST.partner = null; persist(); render(false); },
    'ch-add': function (el) {
      var spec = S.PRESETS.filter(function (c) { return c.id === el.dataset.id; })[0], duo = $('#ch-duo') ? $('#ch-duo').checked : true;
      var c = S.addChallenge(ST, spec, today(), duo); persist();
      if (!c) { toast('Yeh challenge pehle se chal rahi hai.'); return; }
      toast('Challenge shuru: ' + c.title); if (UI.tab === 'home') render(true); else { UI.sa = 'ch'; render(true); }
    },
    'ch-custom': function () {
      var m = $('#cc-metric').value, tg = Math.max(1, Math.min(6236 * 10, +$('#cc-target').value || 0)), dy = Math.max(1, Math.min(60, +$('#cc-days').value || 0));
      var spec = { metric: m, target: tg, days: dy, range: m === 'unique' ? 'all' : '', title: tg + ' ' + S.METRICS[m].label + ' · ' + dy + ' din', en: S.METRICS[m].long + ': ' + tg + ' in ' + dy + ' days' };
      var c = S.addChallenge(ST, spec, today(), $('#ch-duo').checked); persist(); if (!c) toast('Yeh challenge pehle se chal rahi hai.'); else { toast('Challenge shuru ho gayi.'); render(true); }
    },
    'ch-remove': function (el) { S.removeChallenge(ST, el.dataset.key); persist(); render(true); },
    'demo-ram': function () { ST.profile.demoDay = 22; persist(); render(true); toast('Ramadan ka preview: din 22. Settings mein badal sakte ho.'); },
    'demo-off': function () { ST.profile.demoDay = 0; persist(); render(true); },
    'demo-step': function (el) { ST.profile.demoDay = Math.max(0, Math.min(30, ST.profile.demoDay + (+el.dataset.d))); persist(); $('#demo-v').textContent = ST.profile.demoDay || 'Off'; render(true); },
    goal: function (el) { ST.profile.goal = +el.dataset.g; persist(); $$('[data-act="goal"]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.g === ST.profile.goal)); }); if (!sheetOpen()) render(true); else render(true); },
    script: function (el) { ST.profile.script = el.dataset.v; ST.profile.scriptSet = true; persist(); applyPrefs(); $$('[data-act="script"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === ST.profile.script)); }); render(true); },
    arfont: function (el) { ST.profile.arFont = el.dataset.v; persist(); applyPrefs(); $$('[data-act="arfont"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === ST.profile.arFont)); }); render(true); },
    theme: function (el) { ST.profile.theme = el.dataset.v; persist(); applyPrefs(); $$('[data-act="theme"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === ST.profile.theme)); }); },
    perm: function () { askPermission(function () { persist(); sheetSettings(); }); },
    ics: function () { downloadIcs(); },
    sample: function () {
      var t = today(), i, k;
      for (i = 1; i <= 6; i++) { var d = S.shift(t, -i), n = 1 + (i % 3) * 2; for (k = 0; k < n; k++) { var idx = (6 - i) * 7 + k; if (!(idx in ST.reads)) S.recordRead(ST, idx, Q.letters(idx), d); } var a = S.salahDay(ST, d); ST.salah[d] = [1, 1, i % 2 ? 1 : 0, 1, 1]; }
      persist(); closeSheet(); render(false); toast('Sample progress bhar diya. Chahe to "Saara data mita do" se saaf kar lo.');
    },
    reset: function (el) {
      if (el.dataset.armed !== '1') { el.dataset.armed = '1'; el.textContent = 'Pakka? Dobara dabao'; setTimeout(function () { if (el) { el.dataset.armed = ''; el.textContent = 'Saara data mita do'; } }, 3000); return; }
      var keep = ST.profile; ST = S.blank(); ST.profile = Object.assign(ST.profile, { name: keep.name, theme: keep.theme, city: keep.city, onboarded: true }); persist(); closeSheet(); applyPrefs(); render(false); toast('Data saaf ho gaya.');
    },
    about: function () { sheetAbout(); },
    'ob-go': function () {
      var p = ST.profile; p.name = ($('#ob-name').value || '').trim().slice(0, 24); p.remindTime = $('#ob-time').value || '20:00'; p.onboarded = true; persist(); closeSheet(); render(false);
      askPermission(function () {});
    },
    'ob-skip': function () { ST.profile.onboarded = true; persist(); closeSheet(); },
    'sheet-close': function () { closeSheet(); render(true); },
    scrim: function (el, e) { if (e.target === el && ST.profile.onboarded) { closeSheet(); render(true); } }
  };

  function onClick(e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var fn = ACTS[el.dataset.act]; if (fn) fn(el, e);
  }
  function onChange(e) {
    var id = e.target.id, p = ST.profile, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    var map = {
      'st-name': function () { p.name = v.trim().slice(0, 24); }, 'st-remind': function () { p.remind = v; if (v) askPermission(function () { sheetSettings(); }); }, 'st-time': function () { p.remindTime = v || '20:00'; },
      'st-ur': function () { p.showUr = v; }, 'st-tj': function () { p.tajweed = v; }, 'st-en': function () { p.showEn = v; }, 'st-city': function () { p.city = v; },
      'st-rstart': function () { if (v) p.rstart = v; }, 'salah-remind': function () { p.salahRemind = v; if (v) askPermission(function () {}); },
      'fast-today': function () { if (v) ST.fasts[today()] = 1; else delete ST.fasts[today()]; }
    };
    if (!map[id]) return; map[id](); persist(); pcache = {}; mottoText = mottoText;
    if (id === 'st-city') { sheetSettings(); } if (id === 'fast-today') render(true);
  }
  function onInput(e) {
    if (e.target.id === 'sq') { UI.query = e.target.value; var l = $('#slist'); if (l) l.innerHTML = surahRows(); }
  }

  /* ---------- start ---------- */
  function applyHash() { var h = location.hash.slice(1); if (VIEWS[h] && h !== UI.tab) { UI.tab = h; if (h !== 'read') UI.reader = null; render(false); window.scrollTo(0, 0); } }
  function boot() {
    document.addEventListener('click', onClick); document.addEventListener('change', onChange); document.addEventListener('input', onInput);
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'ms-q') { e.preventDefault(); msGo(); return; } if (e.key === 'Escape' && sheetOpen() && ST.profile.onboarded) { closeSheet(); render(true); } });
    window.addEventListener('hashchange', applyHash); window.addEventListener('popstate', onPop); if (window.QMCP) QMCP.onChange(mcpStatusPaint); swipeInit();
    window.addEventListener('scroll', function () { var b = $('.bar'); if (b) b.classList.toggle('scrolled', window.scrollY > 8); }, { passive: true });
    $('#open-settings').addEventListener('click', sheetSettings);
    $('#brand').addEventListener('click', function () { UI.reader = null; go('home'); });
    $('#logo-star').setAttribute('d', STAR11);
    applyPrefs();
    var h = location.hash.slice(1); if (VIEWS[h]) UI.tab = h;
    render(false);
    Tajweed.load('data/tajweed.json').then(function () { if (Q.ready) render(true); }, function () {});
    if (window.Recite) Recite.loadQul('data/qul-recitation.json');
    Q.load('data/quran.json').then(function () { return ST.profile.script === 'indopak' ? Q.loadIndopak('data/indopak.json').then(function () { Q.script = 'indopak'; }, function () { Q.script = 'uthmani'; }) : 0; }).then(function () { render(false); enter(); if (!ST.profile.onboarded) sheetOnboard(); }, function (err) {
      $('#view').innerHTML = '<div class="card"><p class="head">Quran load nahi ho saka</p><p class="tiny" style="margin:6px 0 12px">' + esc(err.message) + '. Internet check karke dobara koshish karo.</p><button class="btn" onclick="location.reload()">Dobara koshish</button></div>';
    });
    setInterval(function () { if (Q.ready) reminderTick(); }, 20000);
    setInterval(function () { if (Q.ready && UI.tab === 'home' && !sheetOpen() && document.visibilityState === 'visible') render(true); }, 60000);
    try { if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
  boot();
})();
