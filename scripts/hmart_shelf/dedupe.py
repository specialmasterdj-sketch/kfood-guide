"""같은 상품이 두 번 등록돼 두 자리에 놓인 것을 한 자리로 (2026-12-24 사장님: '중복셋업된 것들 잡아서 통일해줘')
합치는 기준: ① 바코드가 끝 확인숫자만 다름 (계산해서 맞는 것만) ② 이름·크기·가격대가 같고 사진이나 거래처번호도 같음
합쳐진 바코드는 남는 상품의 d 에 넣고 merged.json 에 적는다 → 검색·Must-Stock 에서 옛 바코드로도 같은 자리가 나온다
이름이 서로 다른 상품인데 바코드만 겹치는 것(등록 실수)은 NOT 에 적어 합치지 않는다
순서: dedupe.py → engine.py → planogram_fixed.py"""
import json, os, re, collections, itertools
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', '..', 'planogram-std', 'data', '')
NOT = {frozenset(p) for p in [('80717611103', '807176111031'), ('80717671000', '807176710005'), ('8373714875', '83737148757'), ('486001900304', '4860019003043'),
       ('490331647142', '4903316471426'), ('3338360101', '33383601014'), ('61636123609', '616361236097'), ('880107325088', '192699001755'), ('880107325088', '19269900175'), ('20097790832', '827468000041')]}
SAME = [('19269900162', '19269900044'), ('880970685145', '880970685109'), ('74281271090', '7889514046'), ('893480405569', '893480402681')]
# 통로가 서로 달랐던 것: 보통은 많이 팔리는 쪽 자리. 아래는 이름을 보고 정한 것 (위에서부터 먼저 맞는 것)
TO = [('PRODUCE', r'TOMATO'), ('DRIED', r'GOJI|DRIED SHRIMP'), ('SNACKS', r'POCKY|MARSHM|BIG ROLL|CHOCO PIE'), ('CANNED', r'TOM YUM SOUP|NATA DE COCO|^JACKFRUIT|CONDENSED'),
      ('ICECREAM', r'ICE CREAM'), ('SEASON', r'CURRY POWDER|FRIED SHALLOT|FRIED GARLIC|HOT POT BASE'), ('DRINKS', r'GINGER ALE'), ('REFRIG', r'BROWN EGG|MILKFISH'), ('DELI', r'KIMCHI \d|KIMCHI \(')]
rd = lambda p: json.load(open(p, encoding='utf-8'))
I = rd(D + 'index.json'); K = [c['key'] for c in I['categories']]; DATA = {k: rd(D + k + '.json') for k in K}
X = {x['c']: (k, x) for k in K for s in DATA[k]['sections'] for r in s['shelves'] for x in r}
core = lambda b: re.sub(r'\D', '', b).lstrip('0')
def chk(b): return str((10 - sum(int(c) * (3 if i % 2 == 0 else 1) for i, c in enumerate(reversed(b))) % 10) % 10)
UN = r'(FL ?OZ|OZ|LBS?|KG|GR?|ML|LT?R?|PCS?|PK|P|CT|EA|SHTS?|T|PACKS?|STICKS?|INCH|CM)'
def norm(n):
    n = re.sub(r'\bFLV?\b|FLAVOU?R(ED)?', '', n.upper()); n = re.sub(r'(\d) +(?=' + UN + r'\b)', r'\1', n); return ' '.join(sorted(re.findall(r'[A-Z]+|\d+(?:\.\d+)?[A-Z]*', n)))
par = {}
def f(a):
    while par.get(a, a) != a: a = par[a]
    return a
def join(a, b):
    if frozenset((a, b)) in NOT: return
    a, b = f(a), f(b)
    if a != b: par[b] = a
S = collections.defaultdict(set)
for c, (k, x) in X.items():
    for cc in [c] + list(x.get('d') or []): S[core(cc)].add(c)
for b, cs in S.items():
    for o in cs: join(min(cs), o)
    if len(b) >= 11 and b[:-1] in S and chk(b[:-1]) == b[-1]:
        for o in S[b[:-1]]:
            for c in cs: join(o, c)
N = collections.defaultdict(list)
for c, (k, x) in X.items(): N[norm(x['n'])].append(c)
for cs in N.values():
    for a, b in itertools.combinations(cs, 2):
        x, y = X[a][1], X[b][1]
        sv = bool(x.get('vc')) and x.get('vc') == y.get('vc') and x['v'] == y['v']; si = bool(x.get('i')) and x.get('i') == y.get('i') and not x.get('ps')
        pr = x['p'] and y['p'] and max(x['p'], y['p']) / min(x['p'], y['p']) <= 1.3
        if sv or (si and pr and re.search(r'\d\s*' + UN + r'\b', x['n'].upper())): join(a, b)
# same.json: 사진·이름을 하나씩 보고 같은 상품으로 확인한 쌍 (2026-12-25 사장님: '아직도 중복 셋업이 많아') — 바코드·이름 표기가 달라 위에서 못 잡는 것
for a, b in SAME + [tuple(p) for p in rd(os.path.join(H, 'same.json'))]:
    if a in X and b in X: join(a, b)
G = collections.defaultdict(list)
for c in X: G[f(c)].append(c)
MP = os.path.join(H, 'merged.json'); M = rd(MP) if os.path.exists(MP) else {}; gone = {}; mv = 0
for v in G.values():
    if len(v) < 2: continue
    v.sort(key=lambda c: (-(X[c][1].get('q') or 0), len(c))); a = v[0]; k, x = X[a]; ks = [X[c][0] for c in v]
    if len(set(ks)) > 1:
        nm = ' '.join(X[c][1]['n'].upper() for c in v); t = next((t for t, r in TO if t in ks and re.search(r, nm)), None)
        if not t and k == 'ICECREAM' : t = next(q for q in ks if q != 'ICECREAM')
        if not t and set(ks) == {'RAMEN', 'REFRIG'} and re.search(r'RAMEN|CUP', nm): t = 'RAMEN'
        k = t or k
    d = list(x.get('d') or [])
    for c in v[1:]:
        y = X[c][1]; x['q'] = (x.get('q') or 0) + (y.get('q') or 0); d += [c] + list(y.get('d') or [])
        if (not x.get('i') or x.get('ps')) and y.get('i') and not y.get('ps'): x['i'] = y['i']; x.pop('ps', None)
        for t in ('p', 'b', 'z', 'v', 'vc'):
            if not x.get(t) and y.get(t): x[t] = y[t]
        if str(y.get('st') or 0) > str(x.get('st') or 0): x['st'] = y['st']
        gone[c] = a; M[c] = [a, y['n']]
    x['d'] = [c for c in dict.fromkeys(d) if c != a]
    if k != X[a][0]: x['_to'] = k; mv += 1
for c, (a, n) in list(M.items()):
    while a in gone: a = gone[a]
    M[c] = [a, n]
add = collections.defaultdict(list)
for k in K:
    for s in DATA[k]['sections']:
        for i, r in enumerate(s['shelves']):
            keep = []
            for x in r:
                if x['c'] in gone: continue
                t = x.pop('_to', None)
                (add[t] if t else keep).append(x)
            s['shelves'][i] = keep
for k, xs in add.items(): DATA[k]['sections'][-1]['shelves'][-1] += xs      # 자리는 engine.py 가 다시 정한다
for k in K: open(D + k + '.json', 'w', encoding='utf-8', newline='').write(json.dumps(DATA[k], ensure_ascii=False, separators=(',', ':')))
json.dump(M, open(MP, 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
print('묶음', len(set(gone.values())), '없앤 자리', len(gone), '통로 정리', mv, '남은 상품', len(X) - len(gone))
