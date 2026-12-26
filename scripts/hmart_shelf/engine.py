"""H마트 선반 사진 기록(rules.txt)을 본보기로 전 상품을 단별로 배치 → layouts/<KEY>.json
rules.txt: '#칸' / '>우선순위 구역이름 @H마트사진 : 상품찾기' / 아래로 맨 윗단→맨 아랫단 순서의 종류 (* = 나머지)
moves.txt: 다른 통로에 잘못 들어가 있던 상품을 제 통로로 옮기는 규칙 / HMART_PHOTO_NOTES.md: 사진을 하나씩 보며 적은 선반 기록
돌리는 순서: python scripts/hmart_shelf/engine.py → python scripts/planogram_fixed.py (상품이 하나라도 빠지거나 겹치면 멈춤)"""
import json, re, sys, os, math, collections
R_ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); D = os.path.join(R_, 'planogram-std', 'data', '')
I = json.load(open(D + 'index.json', encoding='utf-8')); KEYS = [c['key'] for c in I['categories']]
CAT = {k: json.load(open(D + k + '.json', encoding='utf-8')) for k in KEYS}
def items(k): return [x for s in CAT[k]['sections'] for r in s['shelves'] for x in r]
import numpy as np
MAXF = 4; CH = 3
HERE = os.path.dirname(os.path.abspath(__file__))
def rules():
    R, k, b = {}, None, None
    for ln in open(os.path.join(HERE, 'rules.txt'), encoding='utf-8'):
        ln = ln.rstrip('\n').strip()
        if not ln: continue
        if ln[0] == '#': k = ln[1:].strip(); R[k] = []; continue
        if ln == 'KEEP': R[k] = 'KEEP'; continue
        if ln[0] == '>':
            m = re.match(r'>(\d+) (.+?) @(\S+.*?) : (.*)$', ln); assert m, ln
            g, rx = None, m[4]; mm = re.match(r'\{(.+?)\}(.*)$', rx)
            if mm: g, rx = mm[1].split(';'), mm[2]
            no, rx = rx.split(' ~~ ') if ' ~~ ' in rx else (None, rx)          # 'A ~~ B' = A 는 빼고 B
            b = dict(pr=int(m[1]), name=m[2], ph=m[3], g=g, rx=re.compile(rx), no=re.compile(no) if no else None, t=[]); R[k].append(b); continue
        b['t'].append(None if ln == '*' else re.compile(ln))
    return R
def text(x):
    b = str(x.get('b') or '').upper(); n = x['n'].upper()
    return f"[{x['g']}] {n}"
def ntext(x): return x['n'].upper() + ' ' + str(x.get('z') or '').upper()
PACK = re.compile(r'\\d')
def tier(b, x, big):
    T = b['t']; last = len(T) - 1
    if x['w'] >= big: return last
    s = x['n'].upper(); order = list(range(len(T)))
    if T[last] is not None and PACK.search(T[last].pattern): order = [last] + order[:-1]
    for i in order:
        if T[i] is not None and T[i].search(s): return i
    return T.index(None)
def assign(k, xs, bays):
    o = sorted(range(len(bays)), key=lambda i: (bays[i]['pr'], i)); out = collections.defaultdict(list); why = {}
    for x in xs:
        s = text(x); pin = PLACE.get(x['c'])
        if pin and pin[1]:
            i = [j for j, b in enumerate(bays) if b['name'] in pin[1].split(' / ')]; assert i, (x['c'], x['n'], pin); out[i[0]].append(x); continue
        for i in o:
            b = bays[i]
            if b['g'] is not None and not any(('[' + x['g'] + ']').startswith('[' + p) or p in x['g'] for p in b['g']): continue
            if b['no'] and b['no'].search(x['n'].upper()): continue
            if b['rx'].search(s): out[i].append(x); break
        else: raise SystemExit((k, 'no bay', s))
    return out
BULK = r"\b(1[0-9]|[2-9][0-9]) ?LB|\b(1\.[5-9]|[2-9])\d* ?LT?R?\b|1\.\d+ ?KG|\b[3-9](\.\d+)? ?KG|\bGAL|(?<![\d.])64 ?OZ"      # 큰 통·큰 포대는 맨 아랫단에 따로 (H마트 사진)
LOWB = re.compile(r'^ASSI\b|^CRD\b|CHORIPDONG|\bASSI$')      # 아씨·초립동은 아랫단 (2026-12-24 사장님)
def _load(n, d):
    p = os.path.join(HERE, n); return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else d
TOPPLE = set(_load('topple.json', []))                       # 잘 쓰러지는 파우치류 바코드 → 아랫단
PLACE = _load('place.json', {})                              # 재분류한 상품: 바코드 → [통로, 구역 이름]
ORIGIN = _load('origin.json', {})                            # 0 한국 · 1 일본 (origin.py) → 맨 윗단부터 한국, 일본, 그 밖 (2026-12-24 사장님)
JAR = set(_load('jar.json', []))                             # 둥근 통(플라스틱 병·캔 통): 사진을 보고 고른 바코드 → 맨 윗단에 통끼리 (2026-12-25 사장님). 무거운 큰 통은 뺌
LOOK = _load('look.json', {})                                # 사진 번호는 달라도 겉모습이 거의 같은 상품 → 한자리에 나란히 (2026-12-25)
def jar(x): return x['c'] in JAR and not re.search(BULK, x['n'].upper())
def lowb(x): return bool(LOWB.search(x['n'].upper()) or LOWB.search(str(x.get('b') or '').upper()))
def rank(x):
    """작을수록 위: 둥근 통(-4 한국 -3 일본 -2 그 밖 -1 아씨·초립동) → 0 한국 → 1 일본 → 2 그 밖 → 3 중국 설탕"""
    o = ORIGIN.get(x['c'], 2)
    return (-1 if lowb(x) else min(o, 2) - 4) if jar(x) else o
def low(x): return not jar(x) and (x['c'] in TOPPLE or lowb(x))
# 거의 다 파우치인 구역은 옆의 안정적인 구역과 합침 → 캔·병은 위, 파우치는 아래
JOIN = {'HOUSEWARE': [('Pots, Pans & Steamers', 'Stoves & Butane')],
        'DRINKS': [('Canned & Cup Coffee', 'Pouch Ades & Pouch Coffee'), ('Health, Ginseng & Hangover Drinks', 'Jelly & Konjac Drinks')],
        'SEASON': [('Curry & Jjajang', 'Instant Soup & Rice Porridge')], 'REFRIG': [('Tofu, Fried Tofu & Konjac', 'Soups, Stews & Porridge'), ('Banchan & Prepared Sides', 'Fresh Vegetables, Fruit & Prepared Greens')],
        'FROZEN': [('Meat, Bulgogi & Cutlets', 'Soups & Stews')]}
def join(k, L):
    for a, b in JOIN.get(k, []):
        A = next(q for q in L if q[0] == a); B = next(q for q in L if q[0] == b); n = max(len(A[2]), len(B[2])); g = [[] for _ in range(n)]
        for F in (A[2], B[2]):
            for t, q in enumerate(F): g[round(t * (n - 1) / max(1, len(F) - 1))] += q
        A[:] = [a + ' + ' + b, A[1] + ',' + B[1], g]; L.remove(B)
    for q in L: q[2] = sink(q[2])
def sink(f):
    """위→아래: 둥근 통 → 한국 → 일본 → 그 밖 (그 안에서는 원래 종류 순서) → 아씨·초립동·파우치 → 큰 통·큰 포대"""
    bulk = lambda x: bool(re.search(BULK, x['n'].upper())); a = [x for t in f for x in t]
    up = [[x for x in t if not low(x) and not bulk(x) and rank(x) == o] for o in range(-4, 4) for t in f]
    return [t for t in up if t] + [[x for x in a if low(x) and not bulk(x)], [x for x in a if bulk(x)]]
def lines(xs):
    """같은 줄 상품 묶기 (_g): 크기·개수만 다른 같은 이름, 또는 같은 사진 → 한자리에 나란히 (2026-12-24 사장님)"""
    par = {}
    def f(a):
        while par.get(a, a) != a: a = par[a]
        return a
    pic = lambda x: LOOK.get(x['i'], x['i'])
    ph = collections.Counter(pic(x) for x in xs if x.get('i') and not x.get('ps'))
    for x in xs:
        n = re.sub(r'\([^)]*\)', ' ', x['n'].upper()); n = re.sub(r'\b(DS|FLV?|FLAVOU?R(ED)?|PACKS?|STI?CKS?|INSTANT|BOX|EA|PC|PCS|PK|SHTS?|OZ|LB|KG|G|ML|L|CT|CTN|CAN|BTL|BOTTLE|FAMILY|SIZE|LARGE|SMALL|MINI|BIG|S|M|XL)\b', ' ', re.sub(r'\d+(\.\d+)?', ' ', n))
        w = sorted(set(re.findall(r'[A-Z]{2,}', n))); k = ('n', ' '.join(w)) if len(w) > 1 else ('c', x['c'])
        par.setdefault(k, k); a = f(k)
        if x.get('i') and not x.get('ps') and ph[pic(x)] <= 6:
            b = ('i', pic(x)); par.setdefault(b, b); b = f(b)
            if a != b: par[b] = a
        x['_g'] = x['_n'] = k
    for x in xs: x['_g'] = f(x['_g'])
def together(f):
    """한 구역 안에서 같은 줄 상품이 위아래로 갈라져 있으면 한 단으로 모음 (큰 포장은 빼고)"""
    at = collections.defaultdict(list)
    for t, xs in enumerate(f):
        for x in xs:
            if not re.search(BULK, x['n'].upper()): at[x['_g']].append((t, x))
    for v in at.values():
        ts = {t for t, _ in v}
        if len(ts) < 2: continue
        to = max(ts) if max(ts) == len(f) - 1 else max(v, key=lambda p: p[1].get('q') or 0)[0]
        for t, x in v:
            if t != to: f[t].remove(x); f[to].append(x)
def order_items(xs):
    """같은 브랜드끼리, 그 안에서 같은 줄 상품끼리 붙이고, 많이 팔리는 것 먼저"""
    def br(x): return x['n'].upper().split()[0] if x['n'].split() else ''
    top = {}; q = collections.Counter(); gq = collections.Counter()
    for x in xs:
        g = x.get('_g', x['c']); gq[g] += x.get('q') or 0
        if g not in top or (x.get('q') or 0) > (top[g].get('q') or 0): top[g] = x
    lb = lambda x: br(top[x.get('_g', x['c'])])
    for x in xs: q[lb(x)] += x.get('q') or 0
    return sorted(xs, key=lambda x: (0 if low(x) else rank(x), -q[lb(x)], lb(x), -gq[x.get('_g', x['c'])], str(x.get('_g', x['c'])), -(x.get('q') or 0), x['n']))
PAIR = [('^MAXIM INSTANT MOCHA COFFEE MIX 24', 'MAXIM COFFEE MOCHA GOLD'), ('^MAXIM INSTANT COFFEE MIX 24', 'MAXIM ORIGINAL COFFEE MIX'), ('^MAXIM WHITE GOLD COFFEE 20', '^MAXIM WHITE GOLD 100'), ('^CAFE PHO ICED', '^CAFE PHO BLACK'), ('^TGT INSTANT', '^TGT 3IN1')]
def fits(ws, W):
    """한 단에 이 상품들이 들어가고 4줄 이내로 꽉 차는가"""
    m = sum(ws); return m <= W + 1e-6 and MAXF * m >= W * .97
_FB = {}
def bestfill(ws, W):
    """1~4줄로 이 상품들이 단을 최대 얼마나 채울 수 있나 (0~1)"""
    key = (tuple(sorted(ws)), W)
    if key in _FB: return _FB[key]
    C = int(round(W * 20)); mask = (1 << (C + 1)) - 1; b = 1
    for w in key[0]:
        k = int(math.ceil(w * 20 - 1e-6)); b = ((b << k) | (b << 2 * k) | (b << 3 * k) | (b << 4 * k)) & mask
        if not b: break
    _FB[key] = v = (b.bit_length() - 1) / C if b else 0
    return v
def split(items, r, W):
    """순서를 지키며 r개 단으로 나눔 (각 단 1줄폭 ≤ W, 4줄이면 꽉 참)"""
    n = len(items); w = [x['w'] for x in items]; P = np.concatenate([[0], np.cumsum(w)]); tgt = P[-1] / r
    INF = 1e18; best = [[INF] * (n + 1) for _ in range(r + 1)]; prv = [[0] * (n + 1) for _ in range(r + 1)]; best[0][0] = 0
    for a in range(1, r + 1):
        for j in range(1, n + 1):
            i = j - 1
            while i >= 0 and P[j] - P[i] <= W + 1e-6:
                m = P[j] - P[i]
                if best[a - 1][i] < INF:
                    c = best[a - 1][i] + (m - tgt) ** 2 + (1e6 * (1 + W * .97 - MAXF * m) if MAXF * m < W * .97 else 0) + (900 if i and items[i].get('_g') is not None and items[i].get('_g') == items[i - 1].get('_g') else 0) + 6000 * max(0, .985 - bestfill([x['w'] for x in items[i:j]], W))
                    if c < best[a][j]: best[a][j] = c; prv[a][j] = i
                i -= 1
    if best[r][n] >= INF: return None
    out, j = [], n
    for a in range(r, 0, -1): i = prv[a][j]; out.append(items[i:j]); j = i
    return out[::-1]
def faces(items, W):
    """줄 수 1~4 정하기: 단을 끝까지 채우는 게 먼저, 그 안에서 잘 팔리는 상품을 더 많이"""
    G = 20; C = int(round(W * G)); n = len(items); w = [int(math.ceil(x['w'] * G - 1e-6)) for x in items]
    avg = C / max(1, sum(w)); qs = np.array([math.log1p(max(0, x.get('q') or 0)) for x in items]); q0 = qs.mean() or 1
    tg = [min(MAXF, max(1, avg * (.6 + .4 * qs[i] / q0))) for i in range(n)]
    INF = 1e9; dp = np.full(C + 1, INF); dp[0] = 0; ch = []
    for i in range(n):
        nd = np.full(C + 1, INF); c = np.zeros(C + 1, int)
        for f in range(1, MAXF + 1):
            s = f * w[i]
            if s > C: break
            v = np.full(C + 1, INF); v[s:] = dp[:C + 1 - s] + (f - tg[i]) ** 2
            m = v < nd; nd[m] = v[m]; c[m] = f
        dp = nd; ch.append(c)
    ok = np.where(dp < INF)[0]; assert len(ok), 'overflow'
    top = ok[-1]; cand = ok[ok >= top - int(.02 * C)]; u = min(cand, key=lambda j: dp[j] + (top - j) * .06)
    f = [0] * n
    for i in range(n - 1, -1, -1): f[i] = int(ch[i][u]); u -= f[i] * w[i]
    return f
def slots_range(xs, W):
    m = sum(x['w'] for x in xs)
    hi = int(MAXF * m / (W * .97) + 1e-9)
    lo = math.ceil(m / W - 1e-9)
    if lo > 1 or m > W * .9: lo = math.ceil(m * 1.06 / W)
    return lo, max(hi, 0)
def pack(fams, W, S):
    """fams: 위→아래 종류별 상품. 필요한 칸수 n과 종류별 단수 정하고 [n칸][S단] 으로"""
    fams = [f for f in fams if f]
    while True:                                   # 한 단도 못 채우는 종류는 옆 종류와 합침
        R = [slots_range(f, W) for f in fams]; bad = [i for i, (l, h) in enumerate(R) if h < max(1, l)]
        if not bad or len(fams) == 1: break
        i = min(bad, key=lambda i: sum(x['w'] for x in fams[i])); nb = [j for j in (i - 1, i + 1) if 0 <= j < len(fams)]
        j = min(nb, key=lambda j: sum(x['w'] for x in fams[j])); a, b = min(i, j), max(i, j); fams[a:b + 1] = [fams[a] + fams[b]]
    dem = sum(x['w'] * min(MAXF, x['f']) for f in fams for x in f); n = max(1, round(dem / (S * W * .97)))
    while len(fams) > 1 and sum(l for l, _ in R) > n * S:      # 종류가 잘게 나뉘어 칸이 늘면 이웃 종류를 한 단에 이어 놓음 (순서는 그대로)
        i = min(range(len(fams) - 1), key=lambda i: (slots_range(fams[i] + fams[i + 1], W)[0] - R[i][0] - R[i + 1][0], sum(x['w'] for x in fams[i] + fams[i + 1])))
        if slots_range(fams[i] + fams[i + 1], W)[0] >= R[i][0] + R[i + 1][0]: break
        fams[i:i + 2] = [fams[i] + fams[i + 1]]; R = [slots_range(f, W) for f in fams]
    lo, hi = sum(l for l, _ in R), sum(h for _, h in R)
    n = max(n, math.ceil(lo / S))
    if n * S > hi: n = max(math.ceil(lo / S), hi // S)
    T = n * S
    if T > hi or T < lo or n == 0: return None
    d = [sum(x['w'] * min(MAXF, x['f']) for x in f) for f in fams]; r = [l for l, _ in R]
    lw = next((i for i, f in enumerate(fams) if sum(low(x) for x in f) > len(f) / 2), len(fams))
    while sum(r) < T:
        ok = [i for i in range(len(r)) if r[i] < R[i][1]]
        cap = [i for i in ok if not (lw <= i and sum(r[lw:]) >= n * (3 if S == 7 else 2))]      # 아랫단 상품은 아래 3단(냉장·냉동 2단) 안에
        i = max(cap or ok, key=lambda i: d[i] / r[i]); r[i] += 1
    sl = []
    for f, c in zip(fams, r):
        p = split(f, c, W)
        if p is None: return ('split', f, c)
        sl += p
    return [[sl[t * n + s] for t in range(S)] for s in range(n)]
def bay_layout(b, fams, W, S, chunks=None):
    m = sum(x['w'] * min(MAXF, x['f']) for f in fams for x in f); n = max(1, round(m / (S * W * .97)))
    k = chunks or max(1, math.ceil(n / CH - .34)); fams = [order_items(f) for f in fams]
    parts = [[[] for _ in fams] for _ in range(k)]
    for i, f in enumerate(fams):
        tot = sum(x['w'] for x in f); a = 0
        if tot * MAXF < W * k * .97:              # 너무 적으면 한 덩어리에 몰아 둠
            parts[min(k - 1, i % k)][i] = list(f); continue
        j = 0
        while j < len(f):                         # 같은 줄 상품(_g)은 덩어리 경계에서 갈라놓지 않음 (너무 긴 줄은 예외)
            e = j + 1
            while e < len(f) and e - j < 8 and f[e].get('_g') == f[j].get('_g'): e += 1
            g = f[j:e]; gw = sum(x['w'] for x in g); parts[min(k - 1, int((a + gw / 2) / tot * k))][i] += g; a += gw; j = e
    out = []
    for p in parts:
        r = pack(p, W, S)
        if r is None or isinstance(r, tuple): return None
        out += r
    return out
def build(k, R, verbose=0):
    c = CAT[k]; W, S = c['fixture']['w'], c['fixture']['shelves']; xs = items(k); lines(xs); secs = []; rep = []
    px = c['sections'][0]['id'].split('-')[0]
    if R[k] == 'KEEP':
        have = {x['c'] for x in xs}
        for s in c['sections']:
            for r in s['shelves']: r[:] = [x for x in r if x['c'] in have and (x['c'] not in PLACE or set(PLACE[x['c']][1].split(' / ')) & set(s['groups']))]
        old = {x['c'] for s in c['sections'] for r in s['shelves'] for x in r}
        rows = [r for s in c['sections'] for r in s['shelves']]
        for a, b in PAIR:                           # 손으로 짠 커피 칸: 같은 줄 상품을 b 옆으로
            ra = [(r, x) for r in rows for x in r if re.search(a, x['n'])]; rb = next(((r, x) for r in rows for x in r if re.search(b, x['n'])), None)
            for r, x in ra:
                if rb and x is not rb[1]: r.remove(x); rb[0].insert(rb[0].index(rb[1]) + 1, x)
        for x in sorted(xs, key=lambda x: (x['c'] not in PLACE, -x['w'])):   # 새로 들어온 상품: 제 칸에서 같은 종류가 많은 단의 빈자리에
            if x['c'] in old: continue
            pin = PLACE.get(x['c']); tea = bool(re.search(r'\bTEA\b|HONEY|PUREE', x['n'].upper())); best = None
            for s in c['sections']:
                if pin and not set(pin[1].split(' / ')) & set(s['groups']): continue
                for r in s['shelves']:
                    if sum(y['w'] for y in r) + x['w'] > W: continue
                    br = sum(y['n'].split()[0] == x['n'].split()[0] for y in r)
                    sc = sum(('Honey' in y['g']) == tea for y in r) / max(1, len(r)) + .3 * (W - sum(y['w'] for y in r)) / W + .5 * bool(br)
                    if best is None or sc > best[0]: best = (sc, r)
            assert best, (x['n'], pin); best[1].append(x)
        for s in c['sections']:                     # 아씨·초립동·파우치는 아랫단으로
            sh = s['shelves']
            for t in range(len(sh) - 3):
                for x in [x for x in sh[t] if low(x)]:
                    b = min(sh[-3:], key=lambda r: sum(y['w'] for y in r)); need = sum(y['w'] for y in b) + x['w'] - W
                    if need > 0:                      # 자리가 없으면 비슷한 폭의 보통 상품과 맞바꿈
                        o = [(y['w'], r, y) for r in sh[-3:] for y in r if not low(y) and sum(z['w'] for z in r) - y['w'] + x['w'] <= W and sum(z['w'] for z in sh[t]) - x['w'] + y['w'] <= W and not re.search(BULK, y['n'].upper())]
                        assert o, x['n']; _, b, y = min(o, key=lambda q: abs(q[0] - x['w'])); b.remove(y); sh[t].append(y)
                    sh[t].remove(x); b.append(x)
        for s in c['sections']:                     # 한국 → 일본 → 그 밖 순으로 윗단부터: 순서가 뒤집힌 두 단의 비슷한 폭 상품을 맞바꿈
            sh = s['shelves']; free = lambda x: not low(x) and not re.search(BULK, x['n'].upper()); go = True
            while go:
                go = False
                for t in range(len(sh) - 1):
                    for u in range(t + 1, len(sh)):
                        o = [(rank(y) - rank(x), -abs(x['w'] - y['w']), i, j) for i, y in enumerate(sh[t]) for j, x in enumerate(sh[u]) if free(x) and free(y) and rank(x) < rank(y) and sum(z['w'] for z in sh[t]) - y['w'] + x['w'] <= W and sum(z['w'] for z in sh[u]) - x['w'] + y['w'] <= W]
                        if o: _, _, i, j = max(o); sh[t][i], sh[u][j] = sh[u][j], sh[t][i]; go = True
            for r in sh: r.sort(key=lambda x: (rank(x), x['n'].split()[0]))
        for s in c['sections']:                     # 상품이 다 옮겨 가 빈 단은 옆 단 상품을 나눠 채움
            sh = s['shelves']
            for t in range(len(sh)):
                while not sh[t] or MAXF * sum(x['w'] for x in sh[t]) < W * .97:
                    b = max((sh[j] for j in (t - 1, t + 1) if 0 <= j < len(sh)), key=lambda r: sum(x['w'] for x in r)); assert len(b) > 1, s['id']
                    sh[t].append(b.pop())
        for r in rows: assert r and sum(x['w'] for x in r) <= W, [x['n'] for x in r]
        for s in c['sections']: secs.append(dict(id=s['id'], groups=s['groups'], hm='hand', shelves=[[[x['c'], f, None] for x, f in zip(r, faces(r, W))] for r in s['shelves']]))
        return secs, rep
    big = 9.5 if S == 7 else 99; A = assign(k, xs, R[k]); L = []; N = collections.defaultdict(list)
    for i in range(len(R[k])):
        for x in A[i]: N[x['_n']].append((i, x))
    for v in N.values():                           # 크기만 다른 같은 이름이 다른 구역으로 갈라지면 많이 팔리는 쪽 구역으로
        if len({i for i, _ in v}) < 2 or len(v) > 8: continue
        pin = {i for i, x in v if x['c'] in PLACE}
        if len(pin) > 1: continue
        to = pin.pop() if pin else max(v, key=lambda p: p[1].get('q') or 0)[0]
        for i, x in v:
            if i != to: A[i].remove(x); A[to].append(x)
    for i, b in enumerate(R[k]):
        f = [[] for _ in b['t']]
        ws = sorted(x['w'] for x in A[i]); bg = max(big, 1.35 * ws[len(ws) // 2]) if ws else big
        for x in A[i]: f[tier(b, x, bg)].append(x)
        together(f); L.append([b['name'], b['ph'], f])
    join(k, L); i = 0
    while i < len(L):                              # 한 칸을 못 채우는 구역은 옆 구역과 한 칸을 나눠 씀
        nm, ph, f = L[i]; lay = bay_layout(None, f, W, S) if sum(map(len, f)) else None
        if lay is None and sum(map(len, f)):
            for ck in range(1, 6):
                lay = bay_layout(None, f, W, S, ck)
                if lay: break
        if lay is None:
            if not sum(map(len, f)): L.pop(i); continue
            j = i + 1 if i + 1 < len(L) else i - 1
            assert len(L) > 1, (k, nm, 'cannot'); a, b = min(i, j), max(i, j)
            fa, fb = L[a][2], L[b][2]; n = max(len(fa), len(fb)); g = [[] for _ in range(n)]
            for F in (fa, fb):
                for t, q in enumerate(F): g[round(t * (n - 1) / max(1, len(F) - 1))] += q
            L[a:b + 1] = [[L[a][0] + ' + ' + L[b][0], L[a][1] + ',' + L[b][1], sink(g)]]; i = a; continue
        L[i].append(lay); i += 1
    no = 0
    for nm, ph, f, lay in L:
        for s in lay:
            no += 1; secs.append(dict(id=f'{px}-{no:02d}', groups=nm.split(' + '), hm=ph, shelves=[[[x['c'], fc, None] for x, fc in zip(r, faces(r, W))] for r in s]))
        rep.append((nm, len(lay), sum(map(len, f)), [len(q) for q in f]))
    return secs, rep
def moves():
    """다른 통로에 잘못 들어가 있던 상품을 제 통로로"""
    M = []
    for ln in open(os.path.join(HERE, 'moves.txt'), encoding='utf-8'):
        if ln.strip(): m = re.match(r'(\w+)>(\w+) : (.*)$', ln.strip()); no, rx = m[3].split(' ~~ ') if ' ~~ ' in m[3] else (None, m[3]); M.append((m[1], m[2], re.compile(no or r'(?!)'), re.compile(rx)))
    IT = {k: [] for k in KEYS}; mv = []
    for k in KEYS:
        for x in CAT_ITEMS[k]:
            d = next((b for a, b, no, r in M if a == k and r.search(x['n'].upper()) and not no.search(x['n'].upper())), k); IT[d].append(x)
            if d != k: mv.append((k, d, x))
    return IT, mv
CAT_ITEMS = {k: items(k) for k in KEYS}
ALL, MV = moves() if '--moves' in sys.argv else ({k: [x for s in CAT[k]['sections'] for r in s['shelves'] for x in r] for k in KEYS}, [])    # 통로 옮기기는 원본을 새로 받았을 때만 (--moves)
for k in KEYS:                                                # 재분류: 드라이·냉장·냉동이 섞이지 않게 제 통로로
    for x in list(ALL[k]):
        to = PLACE.get(x['c'], [k])[0]
        if to != k: ALL[k].remove(x); ALL[to].append(x)
def items(k): return ALL[k]
if __name__ == '__main__':
    R = rules(); keys = [a for a in sys.argv[1:] if a[0] != '-'] or KEYS; LD = os.path.join(R_, 'scripts', 'planogram_layouts'); tot = 0; TS = [0, 0]
    for k in keys:
        secs, rep = build(k, R); by = {x['c']: x for x in items(k)}; W = CAT[k]['fixture']['w']
        cs = [c for s in secs for r in s['shelves'] for c, _, _ in r]; assert len(cs) == len(set(cs)) == len(by), (k, len(cs), len(by))
        fl = [sum(f * by[c]['w'] for c, f, _ in r) / W for s in secs for r in s['shelves']]; tot += len(cs); TS[0] += len(CAT[k]['sections']); TS[1] += len(secs)
        assert max(fl) <= 1.0011, max(fl)
        F = collections.Counter(f for s in secs for r in s['shelves'] for _, f, _ in r)
        print(f"== {k} {len(CAT[k]['sections'])}→{len(secs)}칸 {len(cs)}개 채움 평균{sum(fl)/len(fl):.3f} 최소{min(fl):.3f} <95%:{sum(v<.95 for v in fl)}/{len(fl)} 줄수{dict(sorted(F.items()))}")
        for r in rep: print('  ', r[1], r[0], r[2], r[3])
        json.dump({'_': 'H마트 사진의 선반 순서를 본받은 단별 진열표 (scripts/hmart_shelf/engine.py)', 'sections': secs}, open(os.path.join(LD, k + '.json'), 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
    print('TOTAL', tot, TS)
