/* ---------- Ramadan Day Planner core: prayer times + schedule builder ---------- */
const CITIES = [
  {id:'isb', name:'Islamabad', group:'Pakistan', lat:33.6844, lng:73.0479, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'rwp', name:'Rawalpindi', group:'Pakistan', lat:33.5651, lng:73.0169, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'lhe', name:'Lahore', group:'Pakistan', lat:31.5204, lng:74.3587, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'khi', name:'Karachi', group:'Pakistan', lat:24.8607, lng:67.0011, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'pew', name:'Peshawar', group:'Pakistan', lat:34.0151, lng:71.5249, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'uet', name:'Quetta', group:'Pakistan', lat:30.1798, lng:66.9750, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'mux', name:'Multan', group:'Pakistan', lat:30.1575, lng:71.4243, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'lyp', name:'Faisalabad', group:'Pakistan', lat:31.4504, lng:73.1350, tz:'Asia/Karachi', method:'karachi', asr:2},
  {id:'mkk', name:'Makkah', group:'Worldwide', lat:21.3891, lng:39.8579, tz:'Asia/Riyadh', method:'makkah', asr:1},
  {id:'dxb', name:'Dubai', group:'Worldwide', lat:25.2048, lng:55.2708, tz:'Asia/Dubai', method:'gulf', asr:1},
  {id:'ist', name:'Istanbul', group:'Worldwide', lat:41.0082, lng:28.9784, tz:'Europe/Istanbul', method:'mwl', asr:1},
  {id:'lon', name:'London', group:'Worldwide', lat:51.5074, lng:-0.1278, tz:'Europe/London', method:'mwl', asr:1},
  {id:'nyc', name:'New York', group:'Worldwide', lat:40.7128, lng:-74.0060, tz:'America/New_York', method:'isna', asr:1},
  {id:'tor', name:'Toronto', group:'Worldwide', lat:43.6532, lng:-79.3832, tz:'America/Toronto', method:'isna', asr:1},
  {id:'jkt', name:'Jakarta', group:'Worldwide', lat:-6.2088, lng:106.8456, tz:'Asia/Jakarta', method:'kemenag', asr:1}
];
const METHODS = {
  karachi:{name:'University of Islamic Sciences, Karachi', fajr:18, isha:18},
  mwl:{name:'Muslim World League', fajr:18, isha:17},
  isna:{name:'ISNA', fajr:15, isha:15},
  makkah:{name:'Umm al-Qura', fajr:18.5, ishaMin:90, ishaMinRamadan:120},
  gulf:{name:'Gulf region', fajr:18.2, isha:18.2},
  kemenag:{name:'Kemenag Indonesia', fajr:20, isha:18}
};

/* ---- math helpers ---- */
const D2R = Math.PI / 180;
const dsin = d => Math.sin(d * D2R), dcos = d => Math.cos(d * D2R), dtan = d => Math.tan(d * D2R);
const darcsin = x => Math.asin(x) / D2R, darccos = x => Math.acos(x) / D2R;
const darctan2 = (y, x) => Math.atan2(y, x) / D2R, darccot = x => Math.atan(1 / x) / D2R;
const fixMod = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };
const fixAngle = a => fixMod(a, 360), fixHour = a => fixMod(a, 24);

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function sunPos(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = fixHour(darctan2(dcos(e) * dsin(L), dcos(L)) / 15);
  return { decl: darcsin(dsin(e) * dsin(L)), eqt: q / 15 - RA };
}

/* ---- date helpers ---- */
const pad2 = n => String(n).padStart(2, '0');
function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; }
function dateKey(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
function addDays(s, n) {
  const { y, m, d } = parseDate(s);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return dateKey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
function daysBetween(a, b) {
  const A = parseDate(a), B = parseDate(b);
  return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 86400000);
}
function tzOffset(tz, y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(dt);
  const g = t => +parts.find(p => p.type === t).value;
  return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - dt.getTime()) / 3600000;
}
function nowIn(tz) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date());
  const g = t => parts.find(p => p.type === t).value;
  return { date: g('year') + '-' + g('month') + '-' + g('day'), min: (+g('hour')) * 60 + (+g('minute')) };
}

/* ---- formatting ---- */
function fmtTime(m) {
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mm = m % 60;
  return (h % 12 || 12) + ':' + pad2(mm) + ' ' + (h >= 12 ? 'PM' : 'AM');
}
function fmtDur(min) {
  min = Math.round(min);
  if (min < 60) return min + ' min';
  const h = Math.floor(min / 60), m = min % 60;
  return h + 'h' + (m ? ' ' + m + 'm' : '');
}

/* ---- prayer times (minutes after midnight, local time) ---- */
function prayerTimes(city, dateStr, asrFactor, inRamadan) {
  const { y, m, d } = parseDate(dateStr);
  const M = METHODS[city.method];
  const tz = tzOffset(city.tz, y, m, d);
  const lat = city.lat, lng = city.lng;
  const jd = julian(y, m, d) - lng / (15 * 24);
  const midDay = t => fixHour(12 - sunPos(jd + t).eqt);
  const angleTime = (angle, t, ccw) => {
    const decl = sunPos(jd + t).decl;
    const v = (-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat));
    if (v < -1 || v > 1) return NaN;
    const h = darccos(v) / 15;
    return midDay(t) + (ccw ? -h : h);
  };
  const asrT = (f, t) => {
    const decl = sunPos(jd + t).decl;
    return angleTime(-darccot(f + dtan(Math.abs(lat - decl))), t, false);
  };
  const seed = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
  let t = Object.assign({}, seed), raw = {};
  for (let i = 0; i < 2; i++) {
    raw = {
      fajr: angleTime(M.fajr, t.fajr / 24, true),
      sunrise: angleTime(0.833, t.sunrise / 24, true),
      dhuhr: midDay(t.dhuhr / 24),
      asr: asrT(asrFactor, t.asr / 24),
      sunset: angleTime(0.833, t.sunset / 24, false),
      isha: M.ishaMin ? seed.isha : angleTime(M.isha, t.isha / 24, false)
    };
    t = {};
    for (const k in raw) t[k] = isFinite(raw[k]) ? raw[k] : seed[k];
  }
  const shift = tz - lng / 15;
  let fajr = isFinite(raw.fajr) ? t.fajr : NaN, isha = isFinite(raw.isha) ? t.isha : NaN;
  const sunrise = t.sunrise + shift, sunset = t.sunset + shift;
  if (!isFinite(fajr) || !isFinite(isha)) {
    const night = sunrise + 24 - sunset;
    if (!isFinite(fajr)) fajr = sunrise - night * (M.fajr / 60); else fajr += shift;
    if (!isFinite(isha)) isha = sunset + night * ((M.isha || 18) / 60); else isha += shift;
  } else { fajr += shift; isha += shift; }
  if (M.ishaMin) isha = sunset + (inRamadan ? M.ishaMinRamadan : M.ishaMin) / 60;
  const r = x => Math.round(x * 60);
  return {
    fajr: r(fajr), sunrise: r(sunrise), dhuhr: r(t.dhuhr + shift + 1 / 60),
    asr: r(t.asr + shift), maghrib: r(sunset), isha: r(isha), tz: tz
  };
}

/* ---- the day plan ---- */
const TARA_NOTE = {
  40: "Eight rak'ah, at home or in the masjid.",
  75: "Twenty rak'ah at the masjid.",
  120: 'Long recitation at the masjid. Bring water and plan a slow evening.'
};

function buildPlan(P, S) {
  const occ = [], blocks = [];
  const overlap = (s, e, gap) => occ.some(o => s < o.e + gap && e > o.s - gap);
  const add = b => { blocks.push(b); occ.push({ s: b.s, e: b.e }); return b; };
  const freeSegs = (a, b, min) => {
    const cuts = occ.filter(o => o.e > a && o.s < b).sort((x, y) => x.s - y.s);
    const segs = []; let cur = a;
    for (const c of cuts) {
      if (c.s > cur) segs.push([cur, Math.min(c.s, b)]);
      cur = Math.max(cur, c.e);
      if (cur >= b) break;
    }
    if (cur < b) segs.push([cur, b]);
    return segs.filter(s => s[1] - s[0] >= min);
  };
  const place = (def, dur, wins, gap) => {
    for (const w of wins) {
      for (let s = w[0]; s + dur <= w[1]; s += 5) {
        if (!overlap(s, s + dur, gap)) return add(Object.assign({}, def, { s: s, e: s + dur }));
      }
    }
    return null;
  };

  const { fajr, sunrise, dhuhr, asr, maghrib, isha } = P;
  const imsak = fajr - 10, sehriS = imsak - 35;
  const wake = S.tahajjud ? sehriS - 25 : sehriS;
  const napMin = S.nap ? 20 : 0;
  const taraEnd = isha + 15 + (S.tara || 0);

  /* anchors: prayers and meals first, everything else flows around them */
  if (S.tahajjud) add({ s: sehriS - 25, e: sehriS, title: 'Tahajjud and dua', note: 'Quiet prayer before Sehri.', cat: 'worship' });
  add({ s: sehriS, e: imsak, title: 'Sehri', ar: 'سحری', note: 'Slow-release food and plenty of water. Stop 10 minutes before Fajr.', cat: 'meal' });
  add({ s: fajr, e: fajr + 15, title: 'Fajr prayer', note: 'The fast begins.', cat: 'worship' });
  add({ s: dhuhr, e: dhuhr + 15, title: 'Dhuhr prayer', note: 'Step away from the desk.', cat: 'worship' });
  if (S.nap) add({ s: dhuhr + 15, e: dhuhr + 35, title: 'Power nap', note: 'Twenty minutes. Set an alarm so it stays short.', cat: 'rest' });
  add({ s: asr, e: asr + 15, title: 'Asr prayer', note: S.asr === 2 ? 'Hanafi time.' : 'Standard time.', cat: 'worship' });
  add({ s: maghrib - 20, e: maghrib, title: 'Dua before iftar', note: 'The last minutes of the fast are a good time for dua.', cat: 'worship' });
  add({ s: maghrib, e: maghrib + 25, title: 'Iftar and Maghrib', ar: 'افطاری', note: 'Dates and water first, then pray.', cat: 'meal' });
  const dinS = maghrib + 25, dinE = Math.min(maghrib + 65, isha - 5);
  if (dinE - dinS >= 15) add({ s: dinS, e: dinE, title: 'Iftar meal', note: 'Fill half the plate with vegetables and protein.', cat: 'meal' });
  add({ s: isha, e: isha + 15, title: 'Isha prayer', note: '', cat: 'worship' });
  if (S.tara > 0) add({ s: isha + 15, e: taraEnd, title: 'Taraweeh', note: TARA_NOTE[S.tara] || '', cat: 'worship' });

  /* work */
  const working = !S.off && S.we > S.ws;
  let workMin = 0;
  if (working) {
    freeSegs(S.ws, S.we, 15).forEach(([a, b]) => {
      let title, note;
      if (a < dhuhr) { title = 'Deep work'; note = 'Focus is usually best in the hours after Sehri. Do the hardest task now.'; }
      else if (a < asr) { title = 'Meetings and light tasks'; note = 'Energy dips after midday. Use it for calls, replies and routine work.'; }
      else { title = 'Wrap-up'; note = 'Keep it light. Close loops and plan tomorrow.'; }
      add({ s: a, e: b, title: title, note: note, cat: 'work' });
      workMin += b - a;
    });
    if (S.commute > 0) {
      freeSegs(S.ws - S.commute, S.ws, 10).forEach(([a, b]) => add({ s: a, e: b, title: 'Commute to work', note: '', cat: 'travel' }));
      freeSegs(S.we, Math.min(S.we + S.commute, maghrib - 20), 10).forEach(([a, b]) => add({ s: a, e: b, title: 'Commute home', note: 'Traffic peaks just before iftar. Leave early.', cat: 'travel' }));
    }
  }

  /* bedtime from the sleep goal */
  const lastEnd = Math.max.apply(null, occ.map(o => o.e));
  const idealBed = Math.min(wake + 1440 - (S.sleep * 60 - napMin), 1440);
  const bed = Math.max(idealBed, lastEnd + 25);
  add({ s: bed - 20, e: bed, title: 'Wind down', note: 'Dhikr, dua, screens off. A glass of water before bed.', cat: 'rest' });

  /* flexible blocks */
  if (S.quran > 0) {
    const first = S.quran <= 30 ? S.quran : Math.ceil(S.quran / 2 / 5) * 5;
    const chunks = S.quran <= 30 ? [S.quran] : [first, S.quran - first];
    const A = [fajr + 15, sunrise + 90];
    const B = [asr + 15, maghrib - 25];
    const C = [Math.max(isha + 15, taraEnd), bed - 25];
    chunks.forEach((c, i) => {
      const wins = i === 0 ? [A, C, B] : [C, B, A];
      const note = i === 0 ? 'Recite after Fajr while the mind is fresh.' : 'Second sitting. Read slowly and reflect.';
      for (let d = c; d >= 10; d -= 5) {
        if (place({ title: 'Quran recitation', note: note, cat: 'quran' }, d, wins, 5)) break;
      }
    });
  }
  if (S.walk) {
    place({ title: 'Light walk', note: 'Keep it easy. A short walk after iftar helps digestion.', cat: 'health' }, 20,
      [[maghrib + 25, isha - 5], [taraEnd + 5, bed - 25]], 5);
  }

  /* open time */
  freeSegs(wake, bed, 30).forEach(([a, b]) => {
    let title, note;
    if (a < 12 * 60) { title = 'Rest'; note = 'Sleep a little more, or rest with screens off.'; }
    else if (a >= maghrib) { title = 'Family time'; note = 'Visit, call or relax.'; }
    else { title = 'Open time'; note = 'A break, errands or extra work.'; }
    blocks.push({ s: a, e: b, title: title, note: note, cat: 'open' });
  });

  const night = wake + 1440 - bed;
  blocks.push({ s: bed, e: wake + 1440, title: 'Sleep', note: fmtDur(night) + ' tonight. Wake for ' + (S.tahajjud ? 'Tahajjud' : 'Sehri') + ' at ' + fmtTime(wake) + '.', cat: 'sleep', sleep: true, night: night });

  /* markers and fasting flags */
  const items = blocks.slice();
  items.forEach(b => { b.fasting = !b.sleep && b.s >= fajr && b.s < maghrib; });
  items.push({ marker: true, label: 'Fast begins', s: fajr });
  items.push({ marker: true, label: 'Fast ends', s: maghrib });
  items.sort((a, b) => a.s - b.s || (b.marker ? 1 : 0) - (a.marker ? 1 : 0));

  /* checks */
  const checks = [];
  checks.push({ level: 'info', label: 'Fast', text: 'Runs ' + fmtDur(maghrib - fajr) + ', from Fajr at ' + fmtTime(fajr) + ' to Maghrib at ' + fmtTime(maghrib) + '.' });

  const total = night + napMin, goal = S.sleep * 60;
  if (total >= goal - 10) {
    checks.push({ level: 'good', label: 'Sleep', text: fmtDur(night) + ' at night' + (napMin ? ' plus a ' + napMin + ' minute nap' : '') + '. Your ' + S.sleep + ' hour goal is met.' });
  } else {
    const tip = !S.nap ? 'Turn on the nap.' : S.tara > 40 ? 'Choose a shorter Taraweeh.' : S.tahajjud ? 'Skip Tahajjud tonight.' : 'Try a shorter Quran session.';
    checks.push({ level: 'warn', label: 'Sleep', text: fmtDur(total) + ' in total, ' + fmtDur(goal - total) + ' under your ' + S.sleep + ' hour goal. ' + tip });
  }

  if (!S.off && S.we <= S.ws) {
    checks.push({ level: 'warn', label: 'Work', text: 'The end time is before the start time. Fix it to plan your workday.' });
  } else if (working) {
    const arrive = S.we + S.commute, slack = maghrib - arrive;
    if (slack >= 25) {
      checks.push({ level: 'good', label: 'Work', text: 'Work ends at ' + fmtTime(S.we) + '. You are home by ' + fmtTime(arrive) + ', ' + fmtDur(slack) + ' before iftar.' });
    } else {
      checks.push({ level: 'warn', label: 'Work', text: 'Your day ends too close to iftar. Leave by ' + fmtTime(maghrib - 25 - S.commute) + ' to be home 25 minutes before Maghrib.' });
    }
  }

  const qPlaced = blocks.filter(b => b.cat === 'quran').reduce((n, b) => n + (b.e - b.s), 0);
  if (S.quran > 0) {
    if (qPlaced < S.quran) {
      checks.push({ level: 'warn', label: 'Quran', text: 'Only ' + qPlaced + ' of ' + S.quran + ' minutes fit. Shorten Taraweeh or work hours to make room.' });
    } else {
      const jpd = qPlaced / 55;
      const j = Math.round(jpd * 10) / 10;
      if (jpd >= 1) checks.push({ level: 'good', label: 'Quran', text: 'About ' + j + ' juz a day. That finishes the Quran by day ' + Math.ceil(30 / jpd) + '.' });
      else checks.push({ level: 'info', label: 'Quran', text: 'About ' + j + ' juz a day, roughly ' + Math.round(jpd * 30) + ' of 30 juz by Eid. One juz a day finishes it in 30 days.' });
    }
  }

  return { items: items, checks: checks, wake: wake, bed: bed, sehriStart: sehriS, workMin: workMin, qPlaced: qPlaced, night: night };
}

if (typeof module !== 'undefined') module.exports = { CITIES, METHODS, prayerTimes, buildPlan, fmtTime, fmtDur, addDays, daysBetween };
