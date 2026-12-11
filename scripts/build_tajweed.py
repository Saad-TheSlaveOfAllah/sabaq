"""Builds data/tajweed.json from @kmaslesa/tajweed (ISC), aligned to our Arabic text by base-letter index.
Usage: python3 scripts/build_tajweed.py path/to/@kmaslesa/tajweed/data.json
Output: list (6236) of flat int arrays [start,end,code, ...] with UTF-16 offsets into quran.json text; code indexes CODES."""
import json, re, sys, pathlib
CODES = 'hslnpmqocfwiaudbg'
root = pathlib.Path(__file__).resolve().parent.parent
k = json.load(open(sys.argv[1]))
q = json.load(open(root/'data/quran.json'))
ayat = [v[0] for s in q for v in s['v']]
assert len(k) == len(ayat) == 6236
def is_mark(c):
    o = ord(c); return 0x64B <= o <= 0x65F or o in (0x670, 0x640, 0x672, 0x673, 0x674) or 0x6D6 <= o <= 0x6ED or o == 0x8F0
def is_base(c):
    o = ord(c); return (0x621 <= o <= 0x64A or 0x671 == o or 0x66E <= o <= 0x6D3 and o != 0x670) and not is_mark(c)
tok = re.compile(r'\[([a-z])(?::\d+)?\[([^\]]*)\]')
out = []; bad = 0
for i, (ks, ar) in enumerate(zip(k, ayat)):
    plain = ''; spans = []; pos = 0
    for m in tok.finditer(ks):
        plain += ks[pos:m.start()]; a = len(plain); plain += m.group(2); spans.append((a, len(plain), m.group(1))); pos = m.end()
    plain += ks[pos:]
    kb = [j for j, c in enumerate(plain) if is_base(c)]
    mb = [j for j, c in enumerate(ar) if is_base(c)]
    norm = lambda c: 'ي' if c in 'ىئ' else ('ا' if c in 'أإٱآ' else c)
    A = [norm(plain[j]) for j in kb]; B = [norm(ar[j]) for j in mb]
    amap = {}; last = -1
    if A == B: amap = {n: n for n in range(len(A))}
    else:
        import difflib
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
            for t in range(i1, i2):
                if tag == 'equal': last = j1 + (t - i1); amap[t] = last
                else: amap[t] = (j1 + min(t - i1, max(j2 - j1 - 1, 0)) if tag == 'replace' and j2 > j1 else max(last, 0))
                if tag == 'replace' and j2 > j1: last = amap[t]
        if sum(1 for t in amap if A[t] != B[amap[t]]) > 3: bad += 1
    # base-letter counter before each plain position
    import bisect
    flat = []
    for a, b, code in spans:
        n0 = bisect.bisect_left(kb, a); n1 = bisect.bisect_left(kb, b)
        letters = list(range(n0, n1)) or ([n0 - 1] if n0 > 0 else [])
        for n in letters:
            n = amap.get(n, 0)
            s = mb[n]; e = s + 1
            while e < len(ar) and is_mark(ar[e]): e += 1
            flat += [s, e, CODES.index(code)]
    out.append(flat)
print('ayat with letter-count mismatch:', bad, 'spans:', sum(len(x) // 3 for x in out))
json.dump(out, open(root/'data/tajweed.json', 'w'), separators=(',', ':'))
