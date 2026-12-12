/* Recitation audio, ayah by ayah.
   Sources are tried in order for each ayah. A QUL (qul.tarteel.ai) ayah-by-ayah recitation file, if you add one as
   data/qul-recitation.json, is used first. Otherwise the app streams from everyayah.com (and the Quran Foundation's
   verses.quran.com for Alafasy). Audio files are never bundled, so the app stays small. */
(function (root) {
  'use strict';
  var pad = function (n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; };
  var EV = 'https://everyayah.com/data/';
  var R = { qul: null, qulName: 'QUL recitation', base: null,
    reciters: [
      { id: 'alafasy', name: 'Mishary Alafasy', dir: 'Alafasy_128kbps', alt: 'https://verses.quran.com/Alafasy/mp3/' },
      { id: 'husary', name: 'Mahmoud Khalil Al-Husary', dir: 'Husary_128kbps' },
      { id: 'sudais', name: 'Abdur-Rahman As-Sudais', dir: 'Abdurrahmaan_As-Sudais_192kbps' },
      { id: 'basit', name: 'Abdul Basit (Murattal)', dir: 'Abdul_Basit_Murattal_192kbps' },
      { id: 'minshawi', name: 'Mohamed Siddiq Al-Minshawi', dir: 'Minshawy_Murattal_128kbps' }
    ] };
  try { var o = new URLSearchParams(root.location.search).get('audio'); if (o && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(o)) R.base = o; } catch (e) {}

  /* Every URL worth trying for one ayah with the chosen reciter, best first. */
  R.urls = function (id, s, a) {
    var k = s + ':' + a, f = pad(s, 3) + pad(a, 3) + '.mp3', out = [];
    if (R.base) return [R.base + f];
    if (id === 'qul' && R.qul && R.qul[k]) out.push(R.qul[k]);
    var r = R.reciters.filter(function (x) { return x.id === id; })[0] || R.reciters[0];
    out.push(EV + r.dir + '/' + f); if (r.alt) out.push(r.alt + f);
    return out;
  };
  R.list = function () { return (R.qul ? [{ id: 'qul', name: R.qulName + ' (QUL)' }] : []).concat(R.reciters); };
  R.name = function (id) { var l = R.list().filter(function (x) { return x.id === id; })[0]; return l ? l.name : R.reciters[0].name; };

  /* QUL's ayah-by-ayah JSON: a list (or an object keyed by "1:1") with ayah_key/surah+ayah and audio_url. */
  R.parseQul = function (j) {
    var arr = Array.isArray(j) ? j : j && (j.verses || j.data || j.recitations) || (j ? Object.keys(j).map(function (k) { return Object.assign({ ayah_key: k }, j[k]); }) : []);
    var m = {}, n = 0;
    arr.forEach(function (e) {
      if (!e) return; var key = e.ayah_key || e.key || (e.surah && e.ayah ? e.surah + ':' + e.ayah : null), u = e.audio_url || e.url || e.audio;
      if (key && u && /^\d+:\d+$/.test(key)) { m[key] = /^https?:/.test(u) ? u : 'https://audio-cdn.tarteel.ai/' + String(u).replace(/^\//, ''); n++; }
    });
    return n ? m : null;
  };
  R.loadQul = function (url) {
    return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { R.qul = R.parseQul(j); if (j && j.name) R.qulName = String(j.name).slice(0, 40); return !!R.qul; }, function () { return false; });
  };
  R.pad = pad;
  if (typeof module !== 'undefined' && module.exports) module.exports = R; else root.Recite = R;
})(typeof globalThis !== 'undefined' ? globalThis : this);
