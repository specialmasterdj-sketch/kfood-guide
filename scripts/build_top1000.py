# build_top1000.py — 지점별 그로서리 Top 1000 (재고 점검 + CORE ITEMS ORDER CENTER 공통 목록)
#   2026-12-02 사장님: "벨라 pos 기준으로 top 500 아이템이 아닌 top 1000 아이템을 우선 만들어야"
#     "top 500 stock inventory 가 완성이 되면, 이를 바탕으로 core items order center를 가동하는 순서"
#     "그로서리만 … 고기, 생선 해산물, 야채 과일, 핫푸드(BIBIB), 스시킹, 비비큐 치킨은 완전 따로 분리"
#
#   판매: 벨라 POS 상품별 판매 1/1~11/4 (Planogram_KimchiStandard_2026-11/data/master.json, _build_master.py 가 만든 것)
#   그로서리 = POS 부서 GROCERY · GROCERY-NONTAX · BEVERAGE · FROZEN · HOUSEHOLD/LIVING
#              + PRODUCE 부서에 잘못 들어간 유제품(DAIRY: 달걀·우유·버터·아이스크림)
#   빼는 것   = PRODUCE(야채·과일) · MEAT/SEAFOOD · DELI/PREPARED FOODS(김밥·스시·반찬·김치·핫푸드)
#              + 냉동 수산 중 근(LB)으로 파는 생선·스시용 AAA (수산 담당)
#   바코드는 기존 Top 500 파일(top500/*.json)의 표기를 그대로 써서 지금까지의 재고 점검 기록이 이어지게 한다.
#
#   python scripts/build_top1000.py   → top1000/<BRANCH>.json  (top500/*.json 은 다른 화면이 쓰므로 그대로 둔다)
import json, os, re, glob, time

HERE = os.path.dirname(os.path.abspath(__file__)); KG = os.path.dirname(HERE)
MASTER = os.path.join(KG, '..', 'Planogram_KimchiStandard_2026-11', 'data', 'master.json')
OUT = os.path.join(KG, 'top1000'); os.makedirs(OUT, exist_ok=True)
N = 1000
DAYS = 308                      # 2026-01-01 ~ 2026-11-04
STORES = {'LASOLAS': 'lasolas', 'MIAMI': 'miami', 'HOLLYWOOD': 'hollywood', 'CORAL_SPRINGS': 'coral', 'PEMBROKE_PINES': 'pembroke'}
GROCERY = {'GROCERY', 'GROCERY-NONTAX', 'BEVERAGE', 'FROZEN', 'HOUSEHOLD/LIVING'}

def is_grocery(s):
    dep, cat, name = s.get('dep', ''), s.get('cat', ''), s.get('name', '').upper()
    if dep == 'PRODUCE' and cat == 'DAIRY (F)': return True
    if dep not in GROCERY: return False
    if cat == 'FROZEN SEAFOOD (F)' and re.search(r'AAA|\(LB\)|/ ?LB\b|PER LB', name): return False
    if NOT_GROCERY.search(name): return False
    return True

# POS 부서는 그로서리인데 실제로는 야채·과일 / 스시 / 매장 제조인 것 (2026-12-02 목록 육안 검수)
NOT_GROCERY = re.compile(r'^(BEAN SPROUT$|CARROT \d|ICEBERE?RG LETTUCE|LETTUCE ROMAINE|MANGO TOMMY|ONION YELLOW|POTATO IDAHO|RED ONIONS$|YELLOW POTATOES$|GARLIC$|SNIPPED GREEN BEANS)'
                         r'|PIER-C CARROT|HOME ?MADE|IKA SANSAI|SUSHI EBI|SUSHI-AAA|SASHIMI')
norm = lambda c: re.sub(r'\D', '', str(c)).lstrip('0')
old = {}                         # 기존 Top 500 바코드 표기 (점검 기록 키)
for f in glob.glob(os.path.join(KG, 'top500', '*.json')):
    try: items = json.load(open(f, encoding='utf-8')).get('items', [])
    except Exception: continue
    for it in items: old.setdefault(norm(it['code']), it['code'])

m = json.load(open(MASTER, encoding='utf-8'))
price = lambda s, st: float((s.get('price_store') or {}).get(st) or s.get('price') or 0)
for br, st in STORES.items():
    sold = [s for s in m if (s['qty'] or {}).get(st, 0) > 0]
    groc = [s for s in sold if is_grocery(s)]
    rows = sorted(groc, key=lambda s: -s['qty'][st])[:N]
    tq = sum(s['qty'][st] for s in sold); tr = sum(s['qty'][st] * price(s, st) for s in sold)
    items = []
    for i, s in enumerate(rows):
        q = s['qty'][st]
        items.append({'rank': i + 1, 'code': old.get(norm(s['code']), '=' + s['code']), 'name': s['name'], 'dept': s['dep'], 'cat': s['cat'],
                      'vendor': s.get('vendor', ''), 'qty': round(q), 'sbtls': round(q * price(s, st), 2)})
    out = {'generatedAt': int(time.time() * 1000), 'branch': br, 'source': 'Vela POS 2026-01-01~11-04 (grocery only)', 'days': DAYS,
           'totalSKUs': len(sold), 'groceryOnly': True,
           'coverageQty': sum(s['qty'][st] for s in rows) / tq if tq else 0,
           'coverageRevenue': sum(it['sbtls'] for it in items) / tr if tr else 0, 'items': items}
    json.dump(out, open(os.path.join(OUT, br + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    kept = sum(1 for it in items if norm(it['code']) in old)
    print(br, len(items), 'grocery of', len(groc), '· same code as Top 500 file', kept, '· qty@1000', rows[-1]['qty'][st] if rows else 0)

# CORE ITEMS ORDER CENTER 도 같은 목록으로 — "top 500 stock inventory 가 완성이 되면, 이를 바탕으로 core items order center를 가동"
#   planogram-std/data/core-grocery1000.json  {branches:{BR:[[code, qty, name], ...rank순]}}  (core.json 과 같은 모양 · 플래노그램 바코드 표기)
SD = os.path.join(KG, 'planogram-std', 'data')
app_code = {str(r[0]).lstrip('0'): str(r[0]) for r in json.load(open(os.path.join(SD, 'search.json'), encoding='utf-8'))}
core = {'generated': time.strftime('%Y-%m-%d'), 'period': 'Jan 1–Nov 4 2026 Vela POS · grocery only', 'branches': {}}
for br in STORES:
    d = json.load(open(os.path.join(OUT, br + '.json'), encoding='utf-8'))
    core['branches'][br] = [[app_code.get(norm(it['code']), norm(it['code'])), it['qty'], it['name']] for it in d['items']]
json.dump(core, open(os.path.join(SD, 'core-grocery1000.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('saved core-grocery1000.json')
