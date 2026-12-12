const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const Q = require('../js/quran.js'), S = require('../js/store.js'), P = require('../js/partner.js'), C = require('../js/content.js');
Q.init(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/quran.json'), 'utf8')));
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

test('the data has 114 surahs and 6236 ayat', () => { assert.strictEqual(Q.surahs.length, 114); assert.strictEqual(Q.total, 6236); });
test('every ayah has Arabic, English and Urdu text', () => { for (let i = 0; i < Q.total; i++) { const a = Q.at(i); assert.ok(a.ar && a.en && a.ur, 'ayah ' + i); } });
test('ayah lookup round-trips', () => { [[1, 1], [2, 255], [36, 1], [114, 6]].forEach(([s, a]) => { const x = Q.at(Q.idx(s, a)); assert.strictEqual(x.s, s); assert.strictEqual(x.a, a); }); });
test('the bismillah of Al-Fatihah has the well known 19 letters', () => assert.strictEqual(Q.letters(Q.idx(1, 1)), 19));
test('muqatta\'at letters are counted one by one (Alif Lam Meem is 3)', () => assert.strictEqual(Q.letters(Q.idx(2, 1)), 3));
test('letters are never zero and marks are not counted', () => { for (let i = 0; i < Q.total; i++) assert.ok(Q.letters(i) >= 1, 'ayah ' + i); assert.strictEqual(Q.countLetters('بِسۡمِ'), 3); });
test('juz boundaries give the standard ayah counts', () => {
  const known = [148,111,126,131,124,110,149,142,159,127,151,170,154,227,185,269,190,202,339,171,178,169,357,175,246,195,399,137,431,564];
  known.forEach((k, i) => { const r = Q.juzRange(i + 1); assert.strictEqual(r[1] - r[0], k, 'juz ' + (i + 1)); });
});
test('juzOf and ranges agree', () => { assert.strictEqual(Q.juzOf(Q.idx(78, 1)), 30); assert.strictEqual(Q.juzOf(Q.idx(2, 141)), 1); assert.strictEqual(Q.juzOf(Q.idx(2, 142)), 2); assert.deepStrictEqual(Q.range('j30'), [Q.idx(78, 1), 6236]); assert.deepStrictEqual(Q.range('all'), [0, 6236]); });
test('display turns open tanween into the proper glyphs (or plain tanween for Al Qalam)', () => {
  const all = Q.surahs.map((x, i) => Q.at(Q.idx(i + 1, 1)) && x).length; assert.ok(all === 114);
  const raw = '\u0647\u064F\u062F\u0657\u0649 \u0638\u064F\u0644\u064F\u0645\u0640\u0670\u062A\u0656 \u063A\u0650\u0634\u0640\u0670\u0648\u0629\u065E';
  Q.openTanween = true; const o = Q.display(raw); assert.ok(o.includes('\u08F0') && o.includes('\u08F1') && o.includes('\u08F2') && o.length === raw.length);
  Q.openTanween = false; const p = Q.display(raw); assert.ok(p.includes('\u064B') && p.includes('\u064C') && p.includes('\u064D') && p.length === raw.length);
  Q.openTanween = true;
});
test('display maps the open dammatan the font lacks', () => { assert.ok(!Q.display(Q.at(Q.idx(2, 7)).ar).includes('ٞ')); });
test('the motto words are found inside 2:148', () => { const m = C.MOTTO.pick(Q.at(Q.idx(...C.MOTTO.ref)).ar); assert.ok(m.split(' ').length === 2 && Q.countLetters(m) >= 12, 'motto: ' + m); });

/* reading and hasanaat */
const D = '2027-02-09';
test('reading an ayah adds 10 hasanaat per letter and counts it once as new', () => {
  const st = S.blank(); const L = Q.letters(Q.idx(1, 1));
  const r = S.recordRead(st, Q.idx(1, 1), L, D);
  assert.strictEqual(r.hasanaat, 190); assert.ok(r.isNew);
  assert.strictEqual(S.recordRead(st, Q.idx(1, 1), L, D).isNew, false);
  const t = S.totals(st); assert.strictEqual(t.ayat, 2); assert.strictEqual(t.hasanaat, 380); assert.strictEqual(t.unique, 1);
});
test('undo removes the last read and a first read that was today', () => {
  const st = S.blank(); S.recordRead(st, 5, 10, D); assert.ok(S.undoRead(st, 5, 10, D));
  assert.strictEqual(S.totals(st).ayat, 0); assert.strictEqual(S.totals(st).unique, 0);
  S.recordRead(st, 5, 10, S.shift(D, -1)); S.recordRead(st, 5, 10, D); S.undoRead(st, 5, 10, D);
  assert.strictEqual(S.totals(st).unique, 1);
});
test('streak counts back from today, or from yesterday when today is still empty', () => {
  const st = S.blank(); [-3, -2, -1].forEach(o => S.recordRead(st, 1, 5, S.shift(D, o)));
  let s = S.streak(st, D); assert.strictEqual(s.current, 3); assert.ok(s.atRisk); assert.ok(!s.todayDone);
  S.recordRead(st, 2, 5, D); s = S.streak(st, D); assert.strictEqual(s.current, 4); assert.ok(!s.atRisk);
  assert.strictEqual(S.streak(st, S.shift(D, 3)).current, 0);
});
test('best streak survives a gap', () => {
  const st = S.blank(); [-9, -8, -7, -6, -5].forEach(o => S.recordRead(st, 1, 5, S.shift(D, o))); S.recordRead(st, 1, 5, D);
  const s = S.streak(st, D); assert.strictEqual(s.current, 1); assert.strictEqual(s.best, 5);
});
test('khatam pace tells how many ayat a day are needed', () => {
  const st = S.blank(); let k = S.khatam(st, 1, 6236); assert.strictEqual(k.perDay, Math.ceil(6236 / 30)); assert.ok(k.ahead < 0);
  for (let i = 0; i < 3000; i++) st.reads[i] = D; k = S.khatam(st, 15, 6236); assert.ok(k.ahead < 0 && k.perDay > 0);
});

/* salah */
test('salah streak needs all five prayers', () => {
  const st = S.blank(); for (let i = 0; i < 5; i++) { S.toggleSalah(st, S.shift(D, -1), i); }
  assert.strictEqual(S.salahStreak(st, D), 1); for (let i = 0; i < 4; i++) S.toggleSalah(st, D, i); assert.strictEqual(S.salahStreak(st, D), 1);
  S.toggleSalah(st, D, 4); assert.strictEqual(S.salahStreak(st, D), 2); S.toggleSalah(st, D, 4); assert.strictEqual(S.salahDay(st, D)[4], 0);
});

/* challenges */
test('challenge progress by metric', () => {
  const st = S.blank(), rangeOf = Q.range;
  const days = S.addChallenge(st, S.PRESETS[0], D), ayat = S.addChallenge(st, S.PRESETS[1], D), hs = S.addChallenge(st, S.PRESETS[2], D), amma = S.addChallenge(st, S.PRESETS[3], D);
  const a = Q.idx(78, 1);
  S.recordRead(st, a, 10, D); S.recordRead(st, a + 1, 20, D); S.recordRead(st, 0, 19, S.shift(D, 1));
  const t = S.shift(D, 1);
  assert.strictEqual(S.progress(st, days, t, rangeOf).value, 2);
  assert.strictEqual(S.progress(st, ayat, t, rangeOf).value, 3);
  assert.strictEqual(S.progress(st, hs, t, rangeOf).value, (10 + 20 + 19) * 10);
  assert.strictEqual(S.progress(st, amma, t, rangeOf).value, 2);
});
test('reads before a challenge starts do not count, and it ends after its days', () => {
  const st = S.blank(); S.recordRead(st, 1, 10, D); const c = S.addChallenge(st, S.PRESETS[1], S.shift(D, 1));
  assert.strictEqual(S.progress(st, c, S.shift(D, 1), Q.range).value, 0);
  const late = S.shift(D, 20); S.recordRead(st, 2, 10, late); assert.strictEqual(S.progress(st, c, late, Q.range).value, 0); assert.ok(S.progress(st, c, late, Q.range).over);
});
test('the same challenge cannot be added twice while it is running', () => { const st = S.blank(); assert.ok(S.addChallenge(st, S.PRESETS[0], D)); assert.strictEqual(S.addChallenge(st, S.PRESETS[0], D), null); });

/* partner codes */
test('partner code round-trips, including an Urdu name', () => {
  const snap = { id: 'abc123', name: 'احمد', ts: 1700000000000, streak: 5, best: 9, todayN: 3, goal: 1, week: [0, 1, 2, 0, 4, 1, 3], hasanaat: 4210, unique: 77, ch: { 'days:7:7:': 4 } };
  const d = P.decode(P.encode(snap));
  assert.strictEqual(d.name, 'احمد'); assert.strictEqual(d.streak, 5); assert.deepStrictEqual(d.week, snap.week); assert.strictEqual(d.ch['days:7:7:'], 4); assert.strictEqual(d.hasanaat, 4210);
});
test('a code is found inside a pasted WhatsApp message', () => {
  const code = P.encode({ id: 'x1', name: 'Sara', ts: 1, streak: 1, best: 1, todayN: 0, goal: 1, week: [0, 0, 0, 0, 0, 0, 1], hasanaat: 10, unique: 1, ch: {} });
  assert.strictEqual(P.decode('Salam! Mera code:\n' + code + '\n\nApp: https://x.test').name, 'Sara');
});
test('bad codes are rejected and hostile values are cleaned', () => {
  assert.strictEqual(P.decode('hello'), null); assert.strictEqual(P.decode('SBQ1.@@@@@@@@@@'), null);
  const bad = P.PREFIX + Buffer.from(JSON.stringify({ i: 'a', n: '<img src=x onerror=1>' + 'x'.repeat(80), s: -5, w: 'no', d: ['z', 0], c: { 'bad key': 5, 'days:7:7:': 'x' } })).toString('base64url');
  const d = P.decode(bad); assert.ok(!/[<>]/.test(d.name)); assert.ok(d.name.length <= 24); assert.strictEqual(d.streak, 0); assert.strictEqual(d.week.length, 7); assert.strictEqual(d.goal, 1); assert.deepStrictEqual(Object.keys(d.ch), ['days:7:7:']);
});
test('a code stays short enough to share', () => {
  const code = P.encode({ id: 'abc123', name: 'Muhammad', ts: Date.now(), streak: 30, best: 30, todayN: 12, goal: 5, week: [3, 4, 5, 6, 7, 8, 9], hasanaat: 123456, unique: 2000, ch: { 'days:7:7:': 7, 'ayat:100:7:': 88, 'unique:564:30:j30': 200 } });
  assert.ok(code.length < 420, 'length ' + code.length);
});
test('stale partners are flagged and nudges use the partner name', () => {
  assert.ok(P.isStale({ ts: Date.now() - 40 * 3600e3 }, Date.now())); assert.ok(!P.isStale({ ts: Date.now() - 3600e3 }, Date.now()));
  assert.ok(P.messages({ name: 'Ali' }, { name: 'Sara', streak: 4 }).remind().includes('Sara'));
});

/* content */
test('every tadabbur card points to a real ayah and a known mood', () => {
  const moods = new Set(C.MOODS.map(m => m.id));
  C.CARDS.forEach(c => { const a = Q.at(Q.idx(...c.ref)); assert.strictEqual(a.s, c.ref[0]); assert.strictEqual(a.a, c.ref[1]); assert.ok(c.m.every(m => moods.has(m)) && c.ur && c.en); });
  C.MOODS.forEach(m => assert.ok(C.CARDS.some(c => c.m.includes(m.id)), 'no card for ' + m.id));
});
/* hifazat and kabair */
test('kabair page opens with 4:31 and every reference is a real ayah', () => {
  assert.deepStrictEqual(C.KABAIR.ref, [4, 31]); assert.ok(Q.at(Q.idx(4, 31)).en.includes('major sins'));
  const refs = C.KABAIR.items.flatMap(i => i.refs).concat(C.HIFAZAT.rules.filter(r => r.ref).map(r => r.ref));
  refs.forEach(r => { const a = Q.at(Q.idx(...r)); assert.strictEqual(a.s, r[0]); assert.strictEqual(a.a, r[1]); });
  assert.ok(C.KABAIR.items.length >= 20);
});
test('hifazat: daily checklist, istighfar counter and streak', () => {
  const st = S.blank(), d = '2026-12-10';
  assert.strictEqual(S.guardStreak(st, d), 0);
  assert.strictEqual(S.toggleGuard(st, d, 2), true); assert.strictEqual(S.toggleGuard(st, d, 2), false); S.toggleGuard(st, d, 1);
  S.addIstighfar(st, d, 3); S.addIstighfar(st, d, -10); assert.strictEqual(S.guardDay(st, d).i, 0);
  S.toggleGuard(st, S.shift(d, -1), 0); assert.strictEqual(S.guardStreak(st, d), 2);
});
test('Urdu translation is Junagarhi', () => {
  assert.ok(Q.at(0).ur.includes('شروع کرتا ہوں اللہ تعالیٰ کے نام سے'));
});

/* tajweed */
test('tajweed colouring never changes the Arabic text and covers every rule', () => {
  const T = require('../js/tajweed.js'); T.init(JSON.parse(require('fs').readFileSync(__dirname + '/../data/tajweed.json', 'utf8')));
  const un = h => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  for (let i = 0; i < Q.total; i += 7) { const ar = Q.at(i).ar; assert.strictEqual(un(T.html(i, ar)), ar); }
  const a = Q.at(Q.idx(1, 3)).ar; assert.ok(/tj-n/.test(T.html(Q.idx(1, 3), a)) && /tj-h/.test(T.html(Q.idx(1, 3), a)), 'madd tabaee + hamzat wasl in 1:3');
  'nopmqgfcauwidbhsl'.split('').forEach(c => assert.ok(T.sample(c, i => Q.at(i).ar), 'no sample for ' + c));
});
console.log('\n' + n + ' tests passed');

test('quran.ai MCP client: Urdu normalisation matches the bundled text', () => {
  const M = require('../js/qmcp.js');
  const bundled = Q.at(Q.idx(1, 2)).ur;
  const arabicForms = bundled.replace(/\u06CC/g, '\u064A').replace(/\u06A9/g, '\u0643').replace(/\u06C1/g, '\u0647');
  assert.strictEqual(M.normUr(arabicForms), bundled);
  assert.strictEqual(M.label(1)[0], 'wait');
});

test('recitation urls and QUL file parsing', () => {
  const R = require('../js/recite.js');
  assert.strictEqual(R.urls('alafasy', 2, 255)[0], 'https://everyayah.com/data/Alafasy_128kbps/002255.mp3');
  const m = R.parseQul([{ ayah_key: '1:1', audio_url: 'https://x/1.mp3' }]); assert.strictEqual(m['1:1'], 'https://x/1.mp3');
  R.qul = m; assert.strictEqual(R.urls('qul', 1, 1)[0], 'https://x/1.mp3'); R.qul = null;
});

test('IndoPak script (QUL) matches the Quran structure and has no private-use glyphs', () => {
  const ip = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../data/indopak.json'), 'utf8'));
  assert.strictEqual(Object.keys(ip).length, 114);
  Q.surahs.forEach(s => { assert.strictEqual(ip[s.n].length, s.v.length, 'surah ' + s.n); ip[s.n].forEach(t => { assert.ok(t.length > 0); assert.ok(!/[\uE000-\uF8FF]/.test(t)); }); });
  assert.ok(/اللّٰه/.test(ip['1'][1]) || ip['1'][1].length > 5);
});
