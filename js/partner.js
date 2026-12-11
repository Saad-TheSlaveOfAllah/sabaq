/* Study partner without a server: each person shares a short code that holds their latest progress.
   Pasting a partner's code shows their streak, week and challenge scores. Reminders go out through WhatsApp.
   Codes are plain base64 JSON. They hold a first name, counts and dates, nothing else. */
(function (root) {
  'use strict';

  var PREFIX = 'SBQ1.';
  var STALE_MS = 36 * 3600 * 1000;

  function b64e(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  var int = function (x, max) { x = Math.floor(Number(x)); return isFinite(x) && x >= 0 ? Math.min(x, max || 1e9) : 0; };

  /* snap: { id, name, streak, best, todayN, goal, week:[7], hasanaat, unique, ch:{ key: value } } */
  function encode(snap) {
    var p = { i: snap.id, n: String(snap.name || '').slice(0, 24), t: snap.ts || Date.now(), s: snap.streak, b: snap.best,
      d: [snap.todayN, snap.goal], w: snap.week, h: snap.hasanaat, u: snap.unique, c: snap.ch || {} };
    return PREFIX + b64e(JSON.stringify(p));
  }
  /* Accepts a bare code or a whole pasted message that contains one. Returns null if it is not a valid code. */
  function decode(text) {
    var m = String(text || '').match(/SBQ1\.[A-Za-z0-9_-]{8,}/);
    if (!m) return null;
    var p; try { p = JSON.parse(b64d(m[0].slice(PREFIX.length))); } catch (e) { return null; }
    if (!p || typeof p !== 'object' || typeof p.i !== 'string') return null;
    var ch = {}; if (p.c && typeof p.c === 'object') Object.keys(p.c).slice(0, 12).forEach(function (k) { if (/^[a-z]+:\d+:\d+:[a-z0-9]*$/.test(k)) ch[k] = int(p.c[k]); });
    var w = Array.isArray(p.w) ? p.w.slice(0, 7).map(function (x) { return int(x, 9999); }) : []; while (w.length < 7) w.unshift(0);
    return {
      id: p.i.replace(/[^a-z0-9]/gi, '').slice(0, 12), name: String(p.n || 'Saathi').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) || 'Saathi',
      ts: int(p.t, 4e12), streak: int(p.s, 9999), best: int(p.b, 9999), todayN: int(p.d && p.d[0], 99999), goal: Math.max(1, int(p.d && p.d[1], 999)),
      week: w, hasanaat: int(p.h), unique: int(p.u, 6236), ch: ch
    };
  }
  function isStale(partner, now) { return !partner.ts || (now - partner.ts) > STALE_MS; }
  function ago(ts, now) {
    var m = Math.max(0, Math.round((now - ts) / 60000));
    if (m < 2) return 'abhi'; if (m < 60) return m + ' min pehle';
    var h = Math.round(m / 60); if (h < 24) return h + ' ghante pehle';
    var d = Math.round(h / 24); return d + (d === 1 ? ' din pehle' : ' din pehle');
  }

  /* Messages are in Roman Urdu. They avoid gendered verbs so they read right for anyone. */
  function messages(me, partner) {
    var p = partner.name, n = me.name || '';
    return {
      invite: function (code, url) {
        return 'Assalamualaikum! Maine Sabaq app par roz Quran parhne ka sabaq shuru kiya hai. Mere saathi ban jao, hum ek doosre ko yaad dilayenge aur neki mein muqabla karenge.\n\nMera code:\n' + code + (url ? '\n\nApp: ' + url : '') + '\n\nCode Sabaq ke Saathi tab mein paste kar do.';
      },
      remind: function () { return 'Assalamualaikum ' + p + '! Aaj ki ayah abhi baqi hai. Sirf ek ayah bhi kaafi hai. Chalo, aaj ka sabaq ho jaye.' + (n ? ' ~ ' + n : ''); },
      cheer: function () { return 'Mashallah ' + p + '! Tumhara ' + partner.streak + ' din ka streak dekh kar dil khush hua. Allah qubool kare. Main bhi peeche nahi hun!' + (n ? ' ~ ' + n : ''); },
      challenge: function (title) { return 'Assalamualaikum ' + p + '! "' + title + '" ka muqabla shuru karte hain? Faastabiqul khayraat: neki mein aage barho. Sabaq mein yehi challenge chunn lo.' + (n ? ' ~ ' + n : ''); },
      update: function (code) { return 'Meri taaza update, ' + p + ':\n' + code; }
    };
  }
  function waLink(text) { return 'https://wa.me/?text=' + encodeURIComponent(text); }

  var API = { PREFIX: PREFIX, encode: encode, decode: decode, isStale: isStale, ago: ago, messages: messages, waLink: waLink };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Partner = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
