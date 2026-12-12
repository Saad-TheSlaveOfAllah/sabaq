/* Quran Foundation's quran.ai MCP server (https://mcp.quran.ai), called straight from the browser over MCP "streamable HTTP"
   (JSON-RPC over POST). The server is public and sends CORS headers, so no account, key or backend is needed.
   Tools used: fetch_grounding_rules, fetch_translation, fetch_tafsir, search_translation.
   Everything degrades gracefully: the bundled offline text stays in place if the server cannot be reached. */
(function (root) {
  'use strict';
  var ENDPOINTS = ['https://mcp.quran.ai', 'https://quran.ai/mcp'];
  try { var o = new URLSearchParams(root.location.search).get('mcp'); if (o && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(o)) ENDPOINTS = [o]; } catch (e) {}

  var M = { status: 'idle', base: null, sid: null, nonce: null, tools: [], err: '', src: {}, UR: 'ur-junagarri', EN: 'en-sahih-international',
    TAFSIR: [['en-maarif-ul-quran', "Maarif-ul-Quran"], ['en-ibn-kathir', 'Ibn Kathir'], ['en-tazkirul-quran', 'Tazkirul Quran']] };
  var rid = 0, conn = null, failedAt = 0, urSet = null, listeners = [];
  M.onChange = function (fn) { listeners.push(fn); };
  function emit() { listeners.forEach(function (f) { try { f(M); } catch (e) {} }); }

  function post(base, body, sid, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, ms || 20000);
    var h = { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream' }; if (sid) h['Mcp-Session-Id'] = sid;
    return fetch(base, { method: 'POST', headers: h, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined }).then(function (res) {
      if (t) clearTimeout(t);
      var sid2 = res.headers.get('mcp-session-id');
      if (!res.ok && res.status !== 202) { var e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
      if (res.status === 202 || body.id === undefined) return { sid: sid2, msg: null };
      return res.text().then(function (txt) { return { sid: sid2, msg: parseBody(txt, body.id) }; });
    }, function (e) { if (t) clearTimeout(t); throw e; });
  }
  /* The reply is either plain JSON or a server-sent-events stream whose "data:" lines hold JSON-RPC messages. */
  function parseBody(txt, id) {
    txt = txt.trim();
    if (txt[0] === '{') return JSON.parse(txt);
    var found = null;
    txt.split(/\r?\n/).forEach(function (l) { if (l.indexOf('data:') === 0) { try { var m = JSON.parse(l.slice(5)); if (m && m.id === id) found = m; } catch (e) {} } });
    if (!found) throw new Error('Empty MCP reply');
    return found;
  }
  function textOf(r) { return (r.content || []).map(function (c) { return c.text || ''; }).join('\n'); }

  function connect() {
    if (conn) return conn;
    if (M.status === 'offline' && Date.now() - failedAt < 30000) return Promise.reject(new Error(M.err || 'offline'));
    M.status = 'connecting'; emit();
    conn = (function next(i, last) {
      if (i >= ENDPOINTS.length) return Promise.reject(last || new Error('No endpoint'));
      var base = ENDPOINTS[i];
      return post(base, { jsonrpc: '2.0', id: ++rid, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'sabaq', version: '1.0' } } }).then(function (r) {
        if (!r.msg || r.msg.error) throw new Error(r.msg && r.msg.error ? r.msg.error.message : 'initialize failed');
        M.base = base; M.sid = r.sid || null;
        return post(base, { jsonrpc: '2.0', method: 'notifications/initialized' }, M.sid).catch(function () {});
      }).then(function () {
        return post(M.base, { jsonrpc: '2.0', id: ++rid, method: 'tools/list', params: {} }, M.sid).then(function (r) { M.tools = ((r.msg && r.msg.result && r.msg.result.tools) || []).map(function (t) { return t.name; }); }).catch(function () {});
      }).then(function () {
        /* The server asks clients to read its grounding rules once; it then hands back a nonce that keeps replies small. */
        return rpc('tools/call', { name: 'fetch_grounding_rules', arguments: {} }, true).then(function (r) { var m = /GROUNDING_NONCE:\s*(\S+)/.exec(textOf(r)); if (m) M.nonce = m[1]; }).catch(function () {});
      }).then(function () { M.status = 'live'; M.err = ''; emit(); return M; }, function (e) { return next(i + 1, e); });
    })(0).catch(function (e) { M.status = 'offline'; M.err = String(e && e.message || e); failedAt = Date.now(); conn = null; emit(); throw e; });
    return conn;
  }
  function rpc(method, params, raw) {
    return post(M.base, { jsonrpc: '2.0', id: ++rid, method: method, params: params }, M.sid).then(function (r) {
      if (r.msg.error) throw new Error(r.msg.error.message || 'MCP error');
      return r.msg.result;
    });
  }
  /* Call one tool and return its structured result (an object). Reconnects once if the session has expired. */
  function call(name, args, retried) {
    return connect().then(function () {
      var a = Object.assign({}, args); if (M.nonce) a.grounding_nonce = M.nonce;
      return rpc('tools/call', { name: name, arguments: a });
    }).then(function (r) {
      if (r.isError) throw new Error(textOf(r).slice(0, 200) || 'Tool error');
      if (r.structuredContent) return r.structuredContent;
      var t = textOf(r); try { return JSON.parse(t); } catch (e) { return { text: t }; }
    }, function (e) {
      if (!retried && e && (e.status === 404 || /session/i.test(e.message))) { conn = null; M.sid = null; return call(name, args, true); }
      throw e;
    });
  }
  /* Follow continuation tokens until the whole answer is in. */
  function callAll(name, args, merge) {
    var acc = {}, pages = 0;
    return (function step(a) {
      return call(name, a).then(function (r) {
        merge(acc, r);
        var pg = r.pagination;
        if (pg && pg.has_more && pg.continuation && ++pages < 14) return step({ continuation: pg.continuation });
        return acc;
      });
    })(args);
  }

  /* ---- Urdu: normalise like the bundled text and accept only glyphs the bundled Urdu font file has ---- */
  function normUr(s) {
    return String(s).normalize('NFKC').replace(/ي|ى/g, 'ی').replace(/ك/g, 'ک').replace(/ه/g, 'ہ').replace(/﴾/g, '(').replace(/﴿/g, ')').replace(/\s+/g, ' ').trim();
  }
  function buildUrSet(Q) {
    var set = {}; Q.surahs.forEach(function (s) { s.v.forEach(function (v) { for (var i = 0; i < v[2].length; i++) set[v[2][i]] = 1; }); }); set[' '] = 1; return set;
  }
  function urOk(Q, s) { if (!urSet) urSet = buildUrSet(Q); for (var i = 0; i < s.length; i++) if (!urSet[s[i]]) return false; return s.length > 0; }
  function cleanEn(s) { return String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }

  var KEY = 'sabaq:mcp:tr:';
  function applyTr(Q, n, data) {
    var s = Q.surahs[n - 1], c = 0;
    Object.keys(data).forEach(function (k) {
      var a = +k, v = s.v[a - 1], d = data[k]; if (!v) return;
      if (d.ur) { var u = normUr(d.ur); if (urOk(Q, u)) { v[2] = u; c++; } }
      if (d.en) { var e = cleanEn(d.en); if (e) v[1] = e; }
    });
    return c;
  }
  /* Fetch Urdu (Junagarhi) + English (Saheeh International) for a whole surah from the MCP server and swap them into the loaded text. */
  var pending = {};
  M.loadSurah = function (Q, n) {
    if (M.src[n] === 'live') return Promise.resolve(false);
    if (pending[n]) return pending[n];
    if (!M.src[n]) { try { var sv = JSON.parse(localStorage.getItem(KEY + n) || 'null'); if (sv && applyTr(Q, n, sv)) { M.src[n] = 'saved'; emit(); } } catch (e) {} }
    var len = Q.surahs[n - 1].v.length;
    pending[n] = callAll('fetch_translation', { ayahs: n + ':1-' + len, editions: [M.UR, M.EN] }, function (acc, r) {
      var res = r.results || {};
      Object.keys(res).forEach(function (ed) {
        var kind = ed.indexOf('ur-') === 0 ? 'ur' : ed.indexOf('en-') === 0 ? 'en' : null; if (!kind) return;
        (res[ed] || []).forEach(function (e) { var a = String(e.ayah).split(':')[1]; (acc[a] = acc[a] || {})[kind] = e.text; });
      });
    }).then(function (data) {
      var c = applyTr(Q, n, data);
      if (!c && !Object.keys(data).length) throw new Error('No translation returned');
      M.src[n] = 'live'; try { localStorage.setItem(KEY + n, JSON.stringify(data)); } catch (e) {} emit(); delete pending[n]; return true;
    }, function (e) { delete pending[n]; return false; });
    return pending[n];
  };
  var tafCache = {};
  M.tafsir = function (s, a, ed) {
    var k = s + ':' + a + ':' + ed; if (tafCache[k]) return Promise.resolve(tafCache[k]);
    return call('fetch_tafsir', { ayahs: s + ':' + a, editions: ed }).then(function (r) {
      var list = (r.results && (r.results[ed] || r.results[Object.keys(r.results)[0]])) || [];
      var out = list.map(function (e) { return { range: e.range, text: e.text, url: e.citation_url }; }); tafCache[k] = out; return out;
    });
  };
  M.search = function (q) {
    return call('search_translation', { query: q, editions: M.EN }).then(function (r) {
      return (r.results || []).map(function (x) { return { key: x.ayah_key, s: x.surah, a: x.ayah, text: cleanEn(x.text), url: x.url, score: x.relevance_score }; });
    });
  };
  M.test = function () { conn = null; M.status = 'idle'; failedAt = 0; return connect().then(function () { return M; }); };
  M.label = function (n) {
    if (M.status === 'live' && M.src[n] === 'live') return ['live', 'Translation: quran.ai MCP · live'];
    if (M.src[n] === 'saved') return ['saved', 'Translation: quran.ai MCP · saved copy'];
    if (M.status === 'connecting' || M.status === 'idle') return ['wait', 'quran.ai MCP se jud raha hai…'];
    return ['off', 'Offline copy (quran.ai MCP se nahi jur saka)'];
  };
  M.normUr = normUr;

  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.QMCP = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
