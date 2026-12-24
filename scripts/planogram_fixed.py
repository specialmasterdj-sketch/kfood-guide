"""H마트 사진을 보고 사람이 정한 단별 진열표(scripts/planogram_layouts/<칸>.json)를 표준 플래노그램에 적용.
   python scripts/planogram_fixed.py          (모든 진열표)
   hmart_relayout.py 를 다시 돌렸다면 그 다음에 꼭 이것도 돌릴 것. 상품이 빠지거나 겹치거나 칸이 넘치면 멈추고 아무것도 쓰지 않음."""
import json, glob, os, collections
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(R, 'planogram-std', 'data', '')
rd = lambda p: json.load(open(p, encoding='utf-8'))
def wr(p, o, **k): open(p, 'w', encoding='utf-8', newline='').write(json.dumps(o, ensure_ascii=False, **k))
index, search, todo = rd(D + 'index.json'), rd(D + 'search.json'), []
files = {os.path.basename(f)[:-5]: f for f in sorted(glob.glob(os.path.join(R, 'scripts', 'planogram_layouts', '*.json')))}
DATA = {c['key']: rd(D + c['key'] + '.json') for c in index['categories']}
flat = lambda d: [x for s in d['sections'] for r in s['shelves'] for x in r]
allold = [x for k in files for x in flat(DATA[k])]; BY = {x['c']: x for x in allold}; assert len(BY) == len(allold), '바코드 중복'
allnew = [c for f in files.values() for s in rd(f)['sections'] for r in s['shelves'] for c, _, _ in r]
miss, extra = set(BY) - set(allnew), set(allnew) - set(BY); dup = [c for c, n in collections.Counter(allnew).items() if n > 1]
assert not (miss or extra or dup), ('빠짐', miss, '없는 상품', extra, '겹침', dup)
for key, f in files.items():
    d = DATA[key]; lay = rd(f)['sections']; by = BY
    secs, over = [], []
    for s in lay:
        assert len(s['shelves']) == d['fixture']['shelves']; rows = []
        for si, r in enumerate(s['shelves']):
            row = []
            for j, (c, fc, w) in enumerate(r):
                x = dict(by[c]); x['f'] = fc or x['f']; x['w'] = w or x['w']; x['l'] = f"{s['id'].replace('-', '')}-{si + 1}-{j + 1:02d}"; row.append(x)
            u = sum(x['f'] * x['w'] for x in row)
            if u > d['fixture']['w'] + .05: over.append((s['id'], si + 1, u))
            rows.append(row)
        secs.append(dict(id=s['id'], groups=s['groups'], shelves=rows))
    assert not over, over
    d['sections'] = secs; xs = [x for s in secs for r in s['shelves'] for x in r]
    c = next(c for c in index['categories'] if c['key'] == key)
    c.update(sections=len(secs), first=secs[0]['id'], last=secs[-1]['id'], skus=len(xs), photos=sum(1 for x in xs if x.get('i')))
    at = next(i for i, r in enumerate(search) if r[3] == key); rest = [r for r in search if r[3] != key]
    search = rest[:at] + [[x['c'], x['n'], x['l'], key] for x in xs] + rest[at:]
    todo.append((key, d))
MG = os.path.join(R, 'scripts', 'hmart_shelf', 'merged.json'); at = {r[0]: r for r in search}; assert len(at) == len(search)
L = [r[2] for r in search]; assert len(L) == len(set(L)), '위치 번호 중복'
for key, d in todo: wr(D + key + '.json', d, separators=(',', ':'))
if os.path.exists(MG): search += [[c, n, at[a][2], at[a][3]] for c, (a, n) in rd(MG).items() if a in at and c not in at]   # 합쳐진 옛 바코드도 찾아지게
wr(D + 'index.json', index, indent=1); wr(D + 'search.json', search, separators=(',', ':'))
print('OK', [k for k, _ in todo], len(search), 'items')
