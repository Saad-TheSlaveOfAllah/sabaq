/* Quran data access: surahs, ayah index, juz table, letter counting.
   Text: Uthmani script from the Noble Qur'an Encyclopedia. English: Saheeh International. Urdu: Maulana Muhammad Junagarhi (both translations via Tanzil).
   Packaged by quran-json (CC BY-SA 4.0). */
(function (root) {
  'use strict';

  /* First ayah (surah, ayah) of each of the 30 juz. Checked against the standard ayah counts per juz in tests. */
  var JUZ_START = [[1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
    [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
    [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]];

  /* Written letters of the Uthmani text: the Arabic letters, plus alef wasla. Vowel signs, small marks and the
     dagger alef are not letters. Each muqatta'at letter is written separately, so each counts. */
  var LETTER = /[ء-غف-يٱ]/g;
  function countLetters(ar) { var m = ar.match(LETTER); return m ? m.length : 0; }

  var ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function toArabicDigits(n) { return String(n).replace(/\d/g, function (d) { return ARABIC_DIGITS[d]; }); }

  /* The data writes the "open" (side-by-side) tanween as U+0657 (fathatan), U+065E (dammatan) and U+0656 (kasratan), which
     most fonts draw as one odd mark (a single upright kasra, for example). Amiri Quran has the proper open-tanween glyphs
     U+08F0-08F2. Fonts without them (Al Qalam) get the ordinary tanween U+064B-064D. Every swap is one character for one, so
     tajweed offsets stay valid. */
  function display(ar) {
    var o = Q.openTanween !== false;
    return ar.replace(/[\u0656\u0657\u065E]/g, function (c) { return c === '\u0657' ? (o ? '\u08F0' : '\u064B') : c === '\u065E' ? (o ? '\u08F1' : '\u064C') : (o ? '\u08F2' : '\u064D'); });
  }

  var Q = { indopak: null, script: 'uthmani', openTanween: true, surahs: [], offset: [], total: 0, juzStart: [], ready: false, _letters: null };

  Q.init = function (data) {
    Q.surahs = data; Q.offset = []; var o = 0;
    data.forEach(function (s) { Q.offset[s.n] = o; o += s.v.length; });
    Q.total = o;
    Q.juzStart = JUZ_START.map(function (p) { return Q.offset[p[0]] + p[1] - 1; });
    Q._letters = new Array(o);
    Q.ready = true;
    return Q;
  };
  Q.load = function (url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('Quran data failed to load (' + r.status + ')'); return r.json(); }).then(Q.init);
  };
  /* IndoPak Nastaleeq script (Quranic Universal Library by Tarteel): { "1": [ayah text, ...], ... }. Loaded on demand. */
  Q.loadIndopak = function (url) {
    if (Q.indopak) return Promise.resolve(Q.indopak);
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('IndoPak script failed to load'); return r.json(); }).then(function (j) { Q.indopak = j; return j; });
  };
  /* Arabic text to show for one ayah in the chosen script. */
  Q.arabic = function (idx) {
    var a = Q.at(idx);
    if (Q.script === 'indopak' && Q.indopak && Q.indopak[a.s]) return Q.indopak[a.s][a.a - 1];
    return display(a.ar);
  };
  Q.idx = function (s, a) { return Q.offset[s] + a - 1; };
  Q.at = function (idx) {
    var lo = 1, hi = 114;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (Q.offset[mid] <= idx) lo = mid; else hi = mid - 1; }
    var s = Q.surahs[lo - 1], a = idx - Q.offset[lo], v = s.v[a];
    return { idx: idx, s: lo, a: a + 1, ar: v[0], en: v[1], ur: v[2], surah: s };
  };
  Q.letters = function (idx) {
    var c = Q._letters[idx];
    if (c === undefined) c = Q._letters[idx] = countLetters(Q.at(idx).ar);
    return c;
  };
  Q.juzOf = function (idx) { var j = 0; while (j + 1 < 30 && Q.juzStart[j + 1] <= idx) j++; return j + 1; };
  Q.juzRange = function (j) { return [Q.juzStart[j - 1], j < 30 ? Q.juzStart[j] : Q.total]; };
  Q.surahRange = function (n) { return [Q.offset[n], Q.offset[n] + Q.surahs[n - 1].v.length]; };
  /* 'all', 'j30' (a juz) or 's2' (a surah) to [lo, hi) */
  Q.range = function (key) {
    if (!key || key === 'all') return [0, Q.total];
    var n = Number(key.slice(1));
    return key[0] === 'j' ? Q.juzRange(n) : Q.surahRange(n);
  };

  Q.countLetters = countLetters; Q.toArabicDigits = toArabicDigits; Q.display = display; Q.JUZ_START = JUZ_START;

  if (typeof module !== 'undefined' && module.exports) module.exports = Q; else root.Quran = Q;
})(typeof globalThis !== 'undefined' ? globalThis : this);
