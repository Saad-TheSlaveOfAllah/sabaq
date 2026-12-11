/* Tajweed colouring: data/tajweed.json holds per-ayah [start,end,code] triples (UTF-16 offsets into the Arabic text). */
var Tajweed = (function () {
  'use strict';
  var CODES = 'hslnpmqocfwiaudbg', data = null, loading = null;
  var LEGEND = [
    ['n', 'Madd tabaee (chhota madd)', '2 harakat'],
    ['p', 'Madd jaaiz (waqf par)', '2, 4 ya 6 harakat'],
    ['o', 'Madd wajib muttasil (bara madd)', '4 se 5 harakat'],
    ['m', 'Madd laazim (sab se bara)', '6 harakat'],
    ['g', 'Ghunnah', '2 harakat ki naak ki awaaz'],
    ['f', 'Ikhfa', 'halki chhupi hui awaaz'],
    ['c', 'Ikhfa shafawi', 'meem ka ikhfa'],
    ['a', 'Idgham ghunnah', 'ghunnah ke saath milana'],
    ['u', 'Idgham bila ghunnah', 'bina ghunnah milana'],
    ['w', 'Idgham shafawi', 'meem ka idgham'],
    ['i', 'Iqlab', 'noon ya tanween ka meem banna'],
    ['q', 'Qalqalah', 'harf ko halka sa uchhalna'],
    ['d', 'Idgham mutajanisayn / mutaqaribayn', 'qareebi huroof ka milna'],
    ['b', 'Idgham mutaqaribayn', 'qareebi huroof ka milna'],
    ['l', 'Laam shamsiyyah', 'likha jata hai, parha nahi jata'],
    ['h', 'Hamzat al-wasl', 'milane par nahi parha jata'],
    ['s', 'Khamosh harf', 'nahi parha jata']
  ];
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  return {
    CODES: CODES, LEGEND: LEGEND, get ready() { return !!data; },
    init: function (d) { data = d; return d; },
    load: function (url) {
      if (data) return Promise.resolve(data);
      if (!loading) loading = fetch(url).then(function (r) { if (!r.ok) throw new Error('Tajweed data ' + r.status); return r.json(); }).then(function (d) { data = d; return d; }, function (e) { loading = null; throw e; });
      return loading;
    },
    /* text must be the ayah's Arabic, same length as the stored one (Quran.display keeps lengths). */
    sample: function (code, textOf) {
      var c = CODES.indexOf(code);
      for (var i = 0; data && i < data.length; i++) for (var k = 0; k < data[i].length; k += 3) {
        if (data[i][k + 2] === c && data[i][k + 1] - data[i][k] <= 4) { var s = textOf(i); return s.slice(data[i][k], data[i][k + 1]); }
      }
      return '';
    },
    html: function (idx, text) {
      var t = data && data[idx];
      if (!t || !t.length) return esc(text);
      var col = new Array(text.length), i, j;
      for (i = 0; i < t.length; i += 3) for (j = t[i]; j < t[i + 1] && j < text.length; j++) col[j] = t[i + 2];
      var out = '', run = '', cur;
      for (i = 0; i <= text.length; i++) {
        var c = i < text.length ? col[i] : -2;
        if (c !== cur && i > 0) { out += cur === undefined ? esc(run) : '<span class="tj tj-' + CODES[cur] + '">' + esc(run) + '</span>'; run = ''; }
        cur = c; if (i < text.length) run += text[i];
      }
      return out;
    }
  };
})();
if (typeof module !== 'undefined') module.exports = Tajweed;
