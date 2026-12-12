/* Sabaq's saved state and the numbers derived from it: reads, hasanaat, streaks, salah, challenges.
   Pure functions over a plain object, so they can be tested in Node. Dates are 'YYYY-MM-DD' strings. */
(function (root) {
  'use strict';

  var KEY = 'sabaq:v1';
  function rid() { return Math.random().toString(36).slice(2, 8); }
  function shift(date, n) {
    var p = date.split('-').map(Number), t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0');
  }
  function between(a, b) {
    var x = a.split('-').map(Number), y = b.split('-').map(Number);
    return Math.round((Date.UTC(y[0], y[1] - 1, y[2]) - Date.UTC(x[0], x[1] - 1, x[2])) / 86400000);
  }

  function blank() {
    return {
      v: 1,
      profile: { id: rid(), name: '', city: 'isb', asr: 1, asrV: 3, goal: 1, remind: true, remindTime: '20:00', salahRemind: false, theme: 'auto',
        showUr: true, showEn: true, arFont: 'amiri', script: 'indopak', reciter: 'alafasy', tajweed: true, size: 1, rstart: '2027-02-09', demoDay: 0, onboarded: false },
      reads: {},      /* ayah index -> first date it was read */
      log: {},        /* date -> { n: reads that day, L: letters read, k: [ayah indexes in order] } */
      last: null,     /* ayah index most recently read */
      bookmarks: [],
      salah: {},      /* date -> [0|1 x5] */
      fasts: {},      /* date -> 1 */
      guard: {},      /* date -> { k: [0|1 x7], i: istighfar count } */
      journal: [],    /* { id, ts, ref, q, text } */
      partner: null,  /* { id, name, ts, streak, ..., sample? } */
      challenges: []  /* { key, title, en, metric, target, days, range, start, duo } */
    };
  }
  function load(storage) {
    var s = blank();
    try {
      var raw = JSON.parse(storage.getItem(KEY) || 'null');
      if (raw && raw.v === 1) {
        Object.keys(s).forEach(function (k) {
          if (raw[k] === undefined) return;
          s[k] = (k === 'profile') ? Object.assign(s.profile, raw.profile) : raw[k];
          if (k === 'profile') { s.profile.asr = 1; s.profile.asrV = 3; if (!s.profile.scriptSet) s.profile.script = 'indopak'; } /* Shafi'i (standard) Asr is the default */
        });
      }
    } catch (e) {}
    return s;
  }
  function save(storage, st) { try { storage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } }

  /* ---------- reading ---------- */
  function day(st, date) { return st.log[date] || { n: 0, L: 0, k: [] }; }
  function recordRead(st, idx, letters, date) {
    var d = st.log[date] || (st.log[date] = { n: 0, L: 0, k: [] });
    var isNew = !(idx in st.reads);
    d.n++; d.L += letters; d.k.push(idx);
    if (isNew) st.reads[idx] = date;
    st.last = idx;
    return { hasanaat: letters * 10, isNew: isNew };
  }
  function undoRead(st, idx, letters, date) {
    var d = st.log[date]; if (!d) return false;
    var at = d.k.lastIndexOf(idx); if (at < 0) return false;
    d.k.splice(at, 1); d.n--; d.L -= letters;
    if (st.reads[idx] === date && d.k.indexOf(idx) < 0) delete st.reads[idx];
    return true;
  }
  function readCountToday(st, idx, date) { var d = st.log[date]; if (!d) return 0; var c = 0; for (var i = 0; i < d.k.length; i++) if (d.k[i] === idx) c++; return c; }

  function totals(st) {
    var n = 0, L = 0;
    Object.keys(st.log).forEach(function (d) { n += st.log[d].n; L += st.log[d].L; });
    return { ayat: n, letters: L, hasanaat: L * 10, unique: Object.keys(st.reads).length };
  }

  function streak(st, today) {
    var has = function (d) { return day(st, d).n > 0; };
    var todayDone = has(today), cur = 0, d = todayDone ? today : shift(today, -1);
    while (has(d)) { cur++; d = shift(d, -1); }
    var best = 0, run = 0, prev = null;
    Object.keys(st.log).filter(has).sort().forEach(function (k) {
      run = (prev && shift(prev, 1) === k) ? run + 1 : 1; prev = k; if (run > best) best = run;
    });
    return { current: cur, best: Math.max(best, cur), todayDone: todayDone, atRisk: !todayDone && cur > 0 };
  }
  function week(st, today) {
    var out = [];
    for (var i = 6; i >= 0; i--) { var d = shift(today, -i); out.push({ date: d, n: day(st, d).n }); }
    return out;
  }

  /* Pace for finishing the whole Quran by day 30 of Ramadan. */
  function khatam(st, rday, total) {
    var unique = Object.keys(st.reads).length, d = Math.min(30, Math.max(1, rday));
    var expected = Math.ceil(d * total / 30), daysLeft = Math.max(1, 30 - d + 1);
    return { unique: unique, expected: expected, ahead: unique - expected, perDay: Math.ceil(Math.max(0, total - unique) / daysLeft), daysLeft: daysLeft, perDayPlan: Math.ceil(total / 30) };
  }

  /* ---------- salah ---------- */
  function salahDay(st, date) { return (st.salah[date] || [0, 0, 0, 0, 0]).slice(); }
  function toggleSalah(st, date, i) {
    var a = st.salah[date] || (st.salah[date] = [0, 0, 0, 0, 0]);
    a[i] = a[i] ? 0 : 1; return a[i];
  }
  function salahStreak(st, today) {
    var full = function (d) { var a = st.salah[d]; return !!a && a.every(Boolean); };
    var d = full(today) ? today : shift(today, -1), c = 0;
    while (full(d)) { c++; d = shift(d, -1); }
    return c;
  }
  function salahWeek(st, today) {
    var out = [];
    for (var i = 6; i >= 0; i--) { var d = shift(today, -i); out.push({ date: d, a: salahDay(st, d) }); }
    return out;
  }

  /* ---------- challenges ---------- */
  var PRESETS = [
    { id: 'streak7', title: '7 din, roz ek ayah', en: 'Read at least one ayah every day for 7 days', metric: 'days', target: 7, days: 7 },
    { id: 'ayat100', title: 'Hafte mein 100 ayat', en: 'Read 100 ayat in one week', metric: 'ayat', target: 100, days: 7 },
    { id: 'hasanaat10k', title: '10,000 hasanaat', en: 'Earn 10,000 hasanaat in 10 days', metric: 'hasanaat', target: 10000, days: 10 },
    { id: 'juzamma', title: 'Juz Amma sprint', en: 'Read all 564 ayat of Juz 30 in 30 days', metric: 'unique', target: 564, days: 30, range: 'j30' },
    { id: 'khatam', title: 'Ramadan takmeel', en: 'Complete the whole Quran in 30 days', metric: 'unique', target: 6236, days: 30, range: 'all' }
  ];
  var METRICS = {
    days: { label: 'din', long: 'Days with a reading' },
    ayat: { label: 'ayat', long: 'Ayat read (repeats count)' },
    hasanaat: { label: 'hasanaat', long: 'Hasanaat earned' },
    unique: { label: 'naye ayat', long: 'New ayat read' }
  };
  function chKey(c) { return [c.metric, c.target, c.days, c.range || ''].join(':'); }

  function addChallenge(st, spec, start, duo) {
    var c = { metric: spec.metric, target: spec.target, days: spec.days, range: spec.range || '', title: spec.title, en: spec.en || '', start: start, duo: !!duo };
    c.key = chKey(c);
    if (st.challenges.some(function (x) { return x.key === c.key && !isOver(x, start); })) return null;
    st.challenges.push(c); return c;
  }
  function removeChallenge(st, key) { st.challenges = st.challenges.filter(function (c) { return c.key !== key; }); }
  function endDate(c) { return shift(c.start, c.days - 1); }
  function isOver(c, today) { return between(c.start, today) >= c.days; }

  /* rangeOf(key) -> [lo, hi) of ayah indexes for 'unique' challenges */
  function progress(st, c, today, rangeOf) {
    var last = shift(c.start, c.days - 1), to = today < last ? today : last, v = 0, d;
    if (c.metric === 'unique') {
      var r = rangeOf ? rangeOf(c.range) : [0, 1e9];
      Object.keys(st.reads).forEach(function (k) { var idx = +k, f = st.reads[k]; if (idx >= r[0] && idx < r[1] && f >= c.start && f <= to) v++; });
    } else {
      for (d = c.start; d <= to; d = shift(d, 1)) {
        var x = st.log[d]; if (!x) continue;
        if (c.metric === 'ayat') v += x.n; else if (c.metric === 'hasanaat') v += x.L * 10; else if (c.metric === 'days' && x.n > 0) v++;
      }
    }
    var daysLeft = Math.max(0, between(today, last) + 1);
    return { value: v, pct: Math.min(1, v / c.target), done: v >= c.target, over: between(c.start, today) >= c.days, daysLeft: daysLeft, notStarted: today < c.start };
  }

  /* ---------- journal ---------- */
  function addJournal(st, entry) { st.journal.unshift(Object.assign({ id: rid(), ts: Date.now() }, entry)); return st.journal[0]; }
  function removeJournal(st, id) { st.journal = st.journal.filter(function (e) { return e.id !== id; }); }

  /* ---------- hifazat ---------- */
  function guardDay(st, date) { var g = st.guard[date]; return g || { k: [0, 0, 0, 0, 0, 0, 0], i: 0 }; }
  function toggleGuard(st, date, i) { var g = st.guard[date] = Object.assign({ k: [0, 0, 0, 0, 0, 0, 0], i: 0 }, st.guard[date]); g.k[i] = g.k[i] ? 0 : 1; return !!g.k[i]; }
  function addIstighfar(st, date, n) { var g = st.guard[date] = Object.assign({ k: [0, 0, 0, 0, 0, 0, 0], i: 0 }, st.guard[date]); g.i = Math.max(0, Math.min(9999, g.i + n)); return g.i; }
  function guardStreak(st, date) { var n = 0, d = date, g = st.guard; if (!(g[d] && g[d].k.some(Boolean))) d = shift(d, -1); while (g[d] && g[d].k.some(Boolean)) { n++; d = shift(d, -1); } return n; }

  var API = { guardDay: guardDay, toggleGuard: toggleGuard, addIstighfar: addIstighfar, guardStreak: guardStreak, KEY: KEY, blank: blank, load: load, save: save, rid: rid, shift: shift, between: between, day: day,
    recordRead: recordRead, undoRead: undoRead, readCountToday: readCountToday, totals: totals, streak: streak, week: week, khatam: khatam,
    salahDay: salahDay, toggleSalah: toggleSalah, salahStreak: salahStreak, salahWeek: salahWeek,
    PRESETS: PRESETS, METRICS: METRICS, chKey: chKey, addChallenge: addChallenge, removeChallenge: removeChallenge, endDate: endDate, isOver: isOver, progress: progress,
    addJournal: addJournal, removeJournal: removeJournal };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Store = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
