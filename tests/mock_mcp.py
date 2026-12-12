"""Tiny stand-in for the quran.ai MCP server (streamable HTTP) so the client can be tested offline.
Run: python3 tests/mock_mcp.py 8765   then open the app with ?mcp=http://localhost:8765"""
import json, sys, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
D = json.load(open(__file__.replace('tests/mock_mcp.py', 'data/quran.json')))
def ur_arabic_forms(s): return s.replace('ی', 'ي').replace('ک', 'ك').replace('ہ', 'ه')
def tr(args):
    cont = args.get('continuation')
    if cont: s, a0, a1, eds, = json.loads(cont)
    else:
        m = re.match(r'(\d+):(\d+)-(\d+)', args['ayahs']); s, a0, a1 = map(int, m.groups()); eds = args['editions']
    page = 80; end = min(a1, a0 + page - 1); res = {}
    for ed in eds:
        res[ed] = [{'ayah': f'{s}:{a}', 'text': (ur_arabic_forms(D[s-1]['v'][a-1][2]) if ed.startswith('ur-') else '[MCP] ' + D[s-1]['v'][a-1][1])} for a in range(a0, end + 1)]
    more = end < a1
    return {'results': res, 'pagination': {'total_items': a1, 'has_more': more, 'continuation': json.dumps([s, end + 1, a1, eds]) if more else None}}
def tool(name, args):
    if name == 'fetch_grounding_rules': return {'content': [{'type': 'text', 'text': 'rules...\nGROUNDING_NONCE: abc123'}]}
    if name == 'fetch_translation': return {'structuredContent': tr(args)}
    if name == 'fetch_tafsir':
        s, a = args['ayahs'].split(':'); ed = args['editions']
        return {'structuredContent': {'results': {ed: [{'ayahs': [args['ayahs']], 'range': args['ayahs'], 'text': f'Mock tafsir ({ed}) for {args["ayahs"]}.\n\nSecond paragraph.', 'citation_url': 'https://tafsir.app/x/' + s + '/' + a}]}, 'pagination': {'total_items': 1, 'has_more': False, 'continuation': None}}}
    if name == 'search_translation':
        return {'structuredContent': {'results': [{'ayah_key': '2:153', 'surah': 2, 'ayah': 153, 'text': 'O you who have believed, seek help through patience and prayer.', 'url': 'x', 'relevance_score': .9}, {'ayah_key': '39:10', 'surah': 39, 'ayah': 10, 'text': 'Indeed, the patient will be given their reward without account.', 'url': 'x', 'relevance_score': .8}], 'pagination': {'has_more': False}}}
    return {'isError': True, 'content': [{'type': 'text', 'text': 'unknown tool'}]}
class H(BaseHTTPRequestHandler):
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', '*'); self.send_header('Access-Control-Expose-Headers', 'Mcp-Session-Id'); self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
    def do_OPTIONS(self): self.send_response(204); self.cors(); self.end_headers()
    def do_POST(self):
        m = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if 'id' not in m: self.send_response(202); self.cors(); self.end_headers(); return
        meth = m['method']; sse = False
        if meth == 'initialize': r = {'protocolVersion': '2025-03-26', 'capabilities': {'tools': {}}, 'serverInfo': {'name': 'mock', 'version': '0'}}
        elif meth == 'tools/list': r = {'tools': [{'name': n} for n in ('fetch_quran', 'fetch_translation', 'fetch_tafsir', 'search_translation', 'search_quran', 'fetch_grounding_rules')]}
        elif meth == 'tools/call': r = tool(m['params']['name'], m['params']['arguments']); sse = True
        else: r = {}
        body = json.dumps({'jsonrpc': '2.0', 'id': m['id'], 'result': r})
        if sse: body = 'event: message\ndata: ' + body + '\n\n'
        self.send_response(200); self.cors(); self.send_header('Content-Type', 'text/event-stream' if sse else 'application/json'); self.send_header('Mcp-Session-Id', 'sess1'); self.end_headers(); self.wfile.write(body.encode())
    def log_message(self, *a): pass
ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8765), H).serve_forever()
