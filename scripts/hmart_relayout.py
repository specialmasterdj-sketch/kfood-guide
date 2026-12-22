# 🗺️ 2026-12-22 사장님: Must-Stock·Full 플래노그램을 H마트 레이아웃 순서대로 재배치
#   근거 = hmart-photos (파일 이름 = 촬영 시각). 2026-04-30 15:32~16:07 통로를 걸으며 찍은 순서 = 진열 순서.
#   냉장 04-29 15:22 · 청과/수산 04-30 09:34~09:41 · 정육 04-29 20:11 · 델리 04-29 20:01. 냉동 일반·아이스크림은 H마트 사진이 없어 기존 순서 유지.
#   사용: python scripts/hmart_relayout.py <기준 커밋>   (그 커밋의 planogram-std/data 를 읽어 다시 배치 — 상품·사진·페이싱은 그대로, 위치만 바꿈)
import collections, json, os, re, subprocess, sys
BASE = sys.argv[1]; D = 'planogram-std/data/'
def old(f): return json.loads(subprocess.run(['git', 'show', f'{BASE}:{D}{f}.json'], capture_output=True, check=True).stdout.decode('utf-8'))
OLD = old('index'); SRC = {c['key']: old(c['key']) for c in OLD['categories']}; OI = {c['key']: c for c in OLD['categories']}
def R(p): r = re.compile(p); return lambda x: bool(r.search(x['n'].upper()))
CUP = R(r'\bCUP\b|BOWL|\(CUP\)')
MULTI = R(r"\d+ ?(PK|PACK|P|PCS|CT)\b|\d+ ?X ?\d|FAMILY")
KOR = {'Nongshim', 'Ottogi', 'Paldo & Korean Others', 'Buldak · Samyang'}
G = lambda k, *g: (lambda K, x: K == k and (not g or x['g'] in g))
def A(sel, f): return lambda K, x: sel(K, x) and f(x)
def N(f): return lambda x: not f(x)
SOY = G('SAUCES', 'Soy Sauce'); OD = lambda *g: G('OTHERDRY', *g); SP = G('SAUCES', 'Spices & Seasonings', 'Other — HQ review'); FL = OD('Flour, Starch & Mixes')
def either(*s): return lambda K, x: any(f(K, x) for f in s)
SS = G('SAUCES'); ANYSO = either(SS, G('OTHERDRY'))

# (통로, 키, 접두어, 제목, 띠 문구, 원래 키(색·선반), H마트 사진 분류, [(묶음 이름, 고르는 조건)…])  — 첫 번째로 맞는 묶음에 들어감, 표시 순서는 ORDER
# 고르는 순서(MATCH)와 진열 순서가 다를 수 있어 (우선순위, 이름, 조건) 으로 적음: 숫자가 작을수록 먼저 고름
P = [
 ('Aisle 1 · Household & Kitchen', 'HOUSEWARE', 'HW', None, None, 'HOUSEWARE', 'houseware', [
   (5, 'Cleaning & Household', G('HOUSEWARE', 'Cleaning & Household')), (5, 'Health & Beauty', G('HOUSEWARE', 'Health & Beauty')),
   (5, 'Tableware & Bowls', G('HOUSEWARE', 'Tableware & Bowls')), (5, 'Storage & Containers', G('HOUSEWARE', 'Storage & Containers')),
   (5, 'Cookware', G('HOUSEWARE', 'Cookware')), (5, 'Rice Cookers & Appliances', G('HOUSEWARE', 'Rice Cookers & Appliances')),
   (5, 'Chopsticks & Utensils', G('HOUSEWARE', 'Chopsticks & Utensils')), (5, 'Toys & Gifts', G('HOUSEWARE', 'Toys & Gifts')), (9, 'Houseware — Other', G('HOUSEWARE'))]),
 ('Aisle 2 · Instant Rice, Cup Noodles & Ramen', 'RAMEN', 'RA', 'INSTANT RICE, CUP NOODLES & RAMEN', 'RAMEN', 'RAMEN', 'ramen_noodles', [
   (3, 'Cooked Rice (Instant)', G('GRAINS', 'Cooked Rice (Instant)')),
   (3, 'Porridge & Nurungji', A(ANYSO, R(r'PORRIDGE|CONGEE|NURUNGJI|SCORCHED RICE'))),
   (4, 'Asian Cup & Bowl Noodles', A(G('RAMEN', 'Southeast Asian Noodles', 'Chinese & Taiwanese Noodles', 'Japanese Ramen & Udon', 'Other Ramen — HQ review'), CUP)),
   (4, 'Korean Cup & Bowl Noodles', A(G('RAMEN', *KOR), CUP)),
   (3, 'Tteokbokki & Pasta Kits', G('RAMEN', 'Tteokbokki & Pasta Kits')),
   (6, 'Nongshim', A(G('RAMEN', 'Nongshim'), MULTI)), (6, 'Ottogi', A(G('RAMEN', 'Ottogi'), MULTI)),
   (6, 'Paldo & Korean Others', A(G('RAMEN', 'Paldo & Korean Others'), MULTI)), (6, 'Buldak · Samyang', A(G('RAMEN', 'Buldak · Samyang'), MULTI)),
   (6, 'Japanese Ramen & Udon', G('RAMEN', 'Japanese Ramen & Udon')), (6, 'Southeast Asian Noodles', G('RAMEN', 'Southeast Asian Noodles')),
   (6, 'Chinese & Taiwanese Noodles', G('RAMEN', 'Chinese & Taiwanese Noodles')), (7, 'Korean Single Packs', G('RAMEN', *KOR)), (9, 'Other Ramen — HQ review', G('RAMEN'))]),
 ('Aisle 3 · Coffee, Seaweed, Dried Goods & Tea', 'COFFEE', 'CF', 'COFFEE & HONEY TEA', 'COFFEE & HONEY', 'TEA', 'tea', [
   (3, 'Coffee Mix & Coffee', G('TEA', 'Coffee Mix & Coffee')), (3, 'Honey & Citron Tea (Jars)', G('TEA', 'Honey & Citron Tea (Jars)'))]),
 ('Aisle 3 · Coffee, Seaweed, Dried Goods & Tea', 'SEAWEED', 'SW', None, None, 'SEAWEED', 'seaweed', [
   (5, 'Seasoned Seaweed Packs', G('SEAWEED', 'Seasoned Seaweed Packs')), (5, 'Sushi Nori & Roasted Sheets', G('SEAWEED', 'Sushi Nori & Roasted Sheets')),
   (5, 'Wakame, Kelp & Sea Vegetables', either(G('SEAWEED', 'Wakame, Kelp & Sea Vegetables'), A(OD('Dried Fruit, Dates & Herbs'), R('KELP|WAKAME|SEAWEED'))))]),
 ('Aisle 3 · Coffee, Seaweed, Dried Goods & Tea', 'DRIED', 'DV', 'DRIED MUSHROOMS, VEGETABLES & JUJUBE', 'DRIED GOODS', 'OTHERDRY', 'dried_food', [
   (6, 'Dried Mushrooms & Vegetables', either(OD('Dried Mushrooms & Vegetables'), G('SEAWEED', 'Dried Vegetables'))),
   (6, 'Dried Fruit, Dates & Herbs', A(OD('Dried Fruit, Dates & Herbs'), N(R('BONITO|SKIPJACK|KATSUO')))),
   (6, 'Dried Seafood', A(OD('Dried Seafood'), N(R('BONITO|SKIPJACK|KATSUO|BROTH')))), (9, 'Pantry — HQ review', OD('Pantry — HQ review'))]),
 ('Aisle 3 · Coffee, Seaweed, Dried Goods & Tea', 'TEA', 'TE', 'TEA', 'TEA', 'TEA', 'tea', [
   (5, 'Korean Grain & Herbal Tea', G('TEA', 'Korean Grain & Herbal Tea')), (5, 'Matcha & Green Tea', G('TEA', 'Matcha & Green Tea')),
   (5, 'Black, Oolong & Fruit Tea', G('TEA', 'Black, Oolong & Fruit Tea')), (5, 'Bubble Tea Kits & Tapioca', G('TEA', 'Bubble Tea Kits & Tapioca'))]),
 ('Aisle 4 · Snacks, Cookies & Cakes', 'SNACKS', 'SN', None, None, 'SNACKS', 'snack', [
   (5, 'Rice Crackers', G('SNACKS', 'Rice Crackers')), (5, 'Nuts, Seeds & Dried', G('SNACKS', 'Nuts, Seeds & Dried')), (5, 'Chocolate & Sticks', G('SNACKS', 'Chocolate & Sticks')),
   (5, 'Cookies & Biscuits', G('SNACKS', 'Cookies & Biscuits')), (5, 'Cakes & Pies', G('SNACKS', 'Cakes & Pies')), (6, 'Korean Chips & Puffs', G('SNACKS', 'Chips & Puffs')), (5, 'Seaweed Snacks', G('SNACKS', 'Seaweed Snacks')),
   (5, 'Seafood Snacks', G('SNACKS', 'Seafood Snacks')), (5, 'Turtle & Potato Chips', A(G('SNACKS', 'Chips & Puffs'), R(r'TURTLE|POTATO|LAY.?S|PRINGLES|HONEY BUTTER|SQUID|WAVE CHIP'))), (5, 'Candy, Gummy & Jelly', G('SNACKS', 'Candy, Gummy & Jelly')), (9, 'Mixed — HQ review', G('SNACKS'))]),
 ('Aisle 4 · Snacks, Cookies & Cakes', 'BAKERY', 'BK', None, None, 'BAKERY', 'snack', 'KEEP'),
 ('Aisle 5 · Rice, Dry Noodles & Flour', 'GRAINS', 'GR', None, None, 'GRAINS', 'grain', [
   (5, 'Mixed Grains & Beans', G('GRAINS', 'Mixed Grains & Beans')), (5, 'Sweet & Specialty Rice', G('GRAINS', 'Sweet & Specialty Rice')),
   (5, 'Rice — Medium Grain (Korean & Japanese)', G('GRAINS', 'Rice — Medium Grain (Korean & Japanese)')), (5, 'Jasmine & Long Grain Rice', G('GRAINS', 'Jasmine & Long Grain Rice'))]),
 ('Aisle 5 · Rice, Dry Noodles & Flour', 'NOODLES', 'NO', None, None, 'NOODLES', 'dry_noodles', [
   (5, g, G('NOODLES', g)) for g in ['Korean Noodles', 'Japanese Udon & Soba', 'Chinese & Egg Noodles', 'Glass & Sweet Potato Noodles', 'Rice Noodles & Vermicelli', 'Rice Paper & Wrappers', 'Pasta & Others', 'Other Noodles — HQ review']]),
 ('Aisle 5 · Rice, Dry Noodles & Flour', 'FLOUR', 'FL', 'FLOUR, FRYING & BAKING MIXES', 'FLOUR & MIXES', 'OTHERDRY', 'flour_powder', [
   (7, 'Wheat Flour', A(FL, R(r'WHEAT|BREAD FLOUR|CAKE FLOUR|ALL.?PURPOSE|SELF.?RISING|PLAIN FLOUR'))),
   (5, 'Pancake & Frying Mix', A(FL, R(r'PANCAKE|BUCHIM|FRY|FRIED|TEMPURA|BATTER|CHICKEN|KARAAGE'))),
   (6, 'Bread Crumbs & Baking Mix', A(FL, R(r'CRUMB|PANKO|BAKING|HOTTEOK|DONUT|DOUGHNUT|CAKE MIX|MUFFIN|COOKIE|YEAST|BREAD MIX|CASTELLA|WAFFLE|TAKOYAKI|MOCHI MIX'))),
   (9, 'Rice Flour & Starch', FL)]),
 ('Aisle 6 · Canned Goods, Soup, Curry & Seasoning', 'CANNED', 'CA', None, None, 'CANNED', 'can', [
   (5, g, G('CANNED', g)) for g in ['Tuna & Canned Fish', 'Luncheon Meat & Canned Meat', 'Vegetables & Bamboo Shoots', 'Fruit in Syrup', 'Coconut Milk & Cream', 'Condensed Milk & Creamer', 'Curry, Soup & Broth', 'Canned — HQ review']]),
 ('Aisle 6 · Canned Goods, Soup, Curry & Seasoning', 'SEASON', 'SE', 'SOUP, CURRY, SEASONING, SUGAR & SALT', 'SOUP · CURRY · SEASONING', 'SAUCES', 'seasoning', [
   (8, 'Instant Soup & Ready Meals', OD('Instant Soup, Porridge & Curry')),
   (4, 'Furikake', A(ANYSO, R(r'FURIKAKE|OCHAZUKE'))),
   (4, 'Wasabi, Mustard & Tubes', A(ANYSO, R(r'WASABI(?!.*(FURIKAKE|MAYO|DRESSING))|\bTUBE\b|MUSTARD'))),
   (5, 'Miso Soup', A(ANYSO, R(r'MISO.*SOUP|SOUP.*MISO|WAKAME SOUP'))),
   (5, 'Japanese & Korean Curry', either(A(G('SAUCES', 'Curry'), N(R(r'PASTE|THAI|MAE.?SRI|MAE.?PLOY|PANANG|MASAMAN'))), A(OD('Instant Soup, Porridge & Curry'), R(r'CURRY|MABO|JJAJANG|HAYASHI')))),
   (6, 'Soup Base & Stock', A(either(G('SAUCES', 'Soup Base & Stock'), A(OD('Dried Seafood'), R('BROTH'))), N(R(r'HONDASHI|BONITO|\bDASHI|HOT ?POT|TSUYU|DASIDA')))),
   (6, 'Dasida & MSG', A(ANYSO, R(r'DASIDA|\bMSG\b|AJI-NO-MOTO|MIWON'))),
   (5, 'Hondashi & Bonito', A(ANYSO, R(r'HONDASHI|BONITO|SKIPJACK|KATSUO|\bDASHI'))),
   (8, 'Spices & Seasonings', either(SP, OD('Salt & Seasoning'))),
   (6, 'Southeast Asian Curry & Soup Paste', A(SS, R(r'CURRY|(TOM|PHO|LAKSA|TAMARIND|SHRIMP|MAE.?SRI).*(PASTE|BASE|SOUP|MIX)'))),
   (7, 'Fried Garlic & Shallot', OD('Fried Garlic & Shallot')),
   (6, 'Hot Pot Base', A(SS, R(r'HOT ?POT|MALA'))),
   (7, 'Sugar & Sweeteners', either(OD('Sugar & Sweeteners'), A(G('SAUCES', 'Syrups & Sweeteners'), R(r'SUGAR|SUGER')))),
   (7, 'Salt', A(either(SP, OD('Salt & Seasoning')), R(r'\bSALT\b(?!.*(SALTED|PISTACHIO|PEPPER))'))),
   (5, 'Red Pepper Powder (Gochugaru)', A(ANYSO, R(r'(RED|HOT|KOREAN).*PEPPER.*(POWDER|FLAKE|COARSE|FINE)|GOCHU ?GARU|CHILL?I.*(POWDER|FLAKE)|PEPPER POWDER')))]),
 ('Aisle 7 · Sauces, Gochujang, Vinegar & Oil', 'SAUCES', 'SA', 'SAUCES, SOY SAUCE & DRESSING', 'SAUCES', 'SAUCES', 'sauce', [
   (6, 'Sriracha & Hot Sauce', A(SS, R(r'SRIRACHA(?!.*MAYO)|SAMBAL|HOT SAUCE|TABASCO|CHILL?I (GARLIC )?SAUCE|SWEET CHILL?I|SWEETENED CHILL?I'))),
   (6, 'Southeast Asian Sauces', either(G('SAUCES', 'Southeast Asian Sauces'), A(SOY, R('TAMARIND')))),
   (8, 'Chinese Sauces', G('SAUCES', 'Chinese Sauces')),
   (7, 'Chinese & Asian Soy Sauce', A(SOY, R(r'\bLKK|LEE KUM|PRB|PEARL RIVER|KIMLAN|\bKL\b|WAN ?JA|\bWJS|HADAY|MAGGI|GOLDEN MOUNTAIN|^GM |SWEET SOY|KECAP|ABC|HEALTHY BOY|SILVER SWAN|DATU|MUSHROOM|DARK|\bAMOY'))),
   (6, 'Japanese Soy Sauce', A(SOY, R(r'^KKM|KIKKOMAN|YAMASA|SAN-?J|TAMARI(?!ND)|SHOYU|^KKK|MARUKIN|HIGASHI|SASHIMI|SUSHI|USUKUCHI'))),
   (9, 'Korean Soy Sauce', SOY),
   (8, 'Japanese Sauces', either(G('SAUCES', 'Japanese Sauces'), A(G('SAUCES', 'Soup Base & Stock'), R('TSUYU')))),
   (6, 'Mayo, Dressing & Dips', G('SAUCES', 'Mayo, Dressing & Dips')),
   (6, 'Korean BBQ Marinade', A(G('SAUCES', 'Korean Pastes & Sauces', 'Other Sauces'), R(r'BULGOGI|KALBI|GALBI|BBQ|B\.B\.Q|\bRIB\b|MARINADE'))),
   (9, 'Other Sauces', G('SAUCES')),
   (6, 'Chili Oil & Crisp', either(G('SAUCES', 'Chili Oil & Crisp'), A(G('SAUCES', 'Oils'), R(r'CHILL?I|LA-YU|RAYU|PEPPER OIL|CRAB PASTE'))))]),
 ('Aisle 7 · Sauces, Gochujang, Vinegar & Oil', 'OILS', 'OV', 'GOCHUJANG, VINEGAR, SYRUP & OIL', 'GOCHUJANG · VINEGAR · OIL', 'SAUCES', 'sauce', [
   (5, 'Gochujang', A(SS, R(r'GOCHU ?JANG|(RED|HOT) ?PEPPER PASTE'))),
   (5, 'Doenjang & Ssamjang', A(SS, R(r'DOEN ?JANG|SSAM ?JANG|SOY ?BEAN (DIPPING )?PASTE|SEASONED (BEAN|SOYBEAN)|CHUNG ?GUK'))),
   (7, 'Vinegar', A(G('SAUCES', 'Vinegar, Mirin & Cooking Wine', 'Other — HQ review'), R(r'VINEGAR|VENEGAR|SUSHI SEASONING'))),
   (8, 'Mirin & Cooking Wine', G('SAUCES', 'Vinegar, Mirin & Cooking Wine')),
   (8, 'Syrups & Sweeteners', G('SAUCES', 'Syrups & Sweeteners')),
   (8, 'Cooking Oil', G('SAUCES', 'Oils')), (5, 'Sesame, Seeds & Nuts', G('GRAINS', 'Sesame, Seeds & Nuts')),
   (7, 'Sesame & Perilla Oil', A(G('SAUCES', 'Oils'), R(r'SESAM[EI]|PERILLA')))]),
 ('Aisle 8 · Drinks', 'DRINKS', 'DR', None, None, 'DRINKS', 'drinks', [
   (8, 'Juice & Fruit Drinks', G('DRINKS', 'Juice & Fruit Drinks')),
   (8, 'Korean & Asian Soda', G('DRINKS', 'Ramune & Soda')), (8, 'Tea & Coffee Drinks', G('DRINKS', 'Tea & Coffee Drinks')),
   (5, 'Ramune', A(G('DRINKS', 'Ramune & Soda'), R('RAMUNE'))),
   (6, 'Pouch Drinks', A(G('DRINKS', 'Juice & Fruit Drinks', 'Tea & Coffee Drinks'), R(r'POUCH|CANTABILE'))),
   (5, 'Milk, Yogurt & Soy Drinks', G('DRINKS', 'Milk, Yogurt & Soy Drinks')), (5, 'Jelly Drinks', G('DRINKS', 'Jelly Drinks')),
   (5, 'Water', G('DRINKS', 'Water')), (5, 'Sports & Energy', G('DRINKS', 'Sports & Energy')),
   (6, 'American Soda', A(G('DRINKS', 'Ramune & Soda'), R(r'\bCOKE\b|COCA|SPRITE|FANTA|PEPSI|DR\.? ?PEPPER|7 ?-?UP|SQUIRT|CANADA DRY|SUNKIST|GINGER ALE|MOUNTAIN DEW|MTN|A&W|SCHWEPPES')))]),
 ('Aisle 9 · Beer, Sake & Soju', 'ALCOHOL', 'AL', None, None, 'ALCOHOL', 'beer_sake_soju', [
   (5, g, G('ALCOHOL', g)) for g in ['Beer', 'Spirits & RTD Cocktails', 'Sake', 'Plum & Fruit Wine', 'Makgeolli & Korean Rice Wine', 'Soju']]),
 ('Refrigerated', 'REFRIG', 'RF', None, None, 'REFRIG', 'refrigerated', [
   (5, g, G('REFRIG', g)) for g in ['Tofu & Konjac', 'Fresh Noodles & Rice Cake', 'Soups, Dumplings & Ready Meals', 'Desserts & Bakery', 'Dairy & Butter', 'Eggs', 'Meat, Fish Cake & Seafood', 'Kimchi, Pickles & Salted Seafood', 'Miso, Pastes & Sauces', 'Refrigerated — HQ review']]),
 ('Frozen', 'FZSEAFOOD', 'FS', None, None, 'FZSEAFOOD', 'seafood', [
   (5, g, G('FZSEAFOOD', g)) for g in ['Fish (Whole & Fillet)', 'Squid, Octopus & Shellfish', 'Shrimp', 'Roe, Sushi & Seaweed Salad', 'Fish Cake & Crab Stick', 'Dried Fish & Anchovy']]),
 ('Frozen', 'FROZEN', 'FZ', None, None, 'FROZEN', 'frozen', 'KEEP'), ('Frozen', 'ICECREAM', 'IC', None, None, 'ICECREAM', 'frozen', 'KEEP'),
 ('Produce', 'PRODUCE', 'PR', None, None, 'PRODUCE', 'produce', [
   (5, g, G('PRODUCE', g)) for g in ['Fruits', 'Mushrooms', 'Peppers, Squash & Others', 'Leafy Greens & Herbs', 'Cabbage, Sprouts & Brassicas', 'Roots, Tubers & Aromatics', 'Dairy & Eggs']]),
 ('Seafood', 'SEAFOOD', 'SF', None, None, 'SEAFOOD', 'seafood', [
   (5, g, G('SEAFOOD', g)) for g in ['Whole Fish & Fillets', 'Squid & Octopus', 'Shellfish', 'Shrimp & Crab', 'Sushi & Sashimi Grade']]),
 ('Meat', 'MEAT', 'MT', None, None, 'MEAT', 'meat', [
   (5, g, G('MEAT', g)) for g in ['Marinated & Prepared', 'Beef', 'Pork', 'Chicken, Duck & Poultry', 'Meat — Other']]),
 ('Deli', 'DELI', 'DL', None, None, 'DELI', 'sidedish', [
   (5, g, G('DELI', g)) for g in ['Kimbap', 'Banchan', 'Kimchi', 'Ready-to-Eat', 'Sushi']]),
]

# ── 모든 상품을 묶음에 배정 ──
items = [(K, x) for K, d in SRC.items() for s in d['sections'] for r in s['shelves'] for x in r]
rules = sorted([(pr, ci, gi, name, f) for ci, c in enumerate(P) if c[7] != 'KEEP' for gi, (pr, name, f) in enumerate(c[7])], key=lambda t: t[0])
keep = {c[1] for c in P if c[7] == 'KEEP'}
bucket = collections.defaultdict(list); lost = []
for K, x in items:
    if K in keep: continue
    for pr, ci, gi, name, f in rules:
        if f(K, x): bucket[(ci, gi)].append(dict(x, g=name)); break
    else: lost.append((K, x['g'], x['n']))
assert not lost, lost[:20]

def pack(prefix, fx, groups):
    """원래 _build_planogram.py 와 같은 규칙: 묶음 순서 → 브랜드(판매순) → 섹션, 큰 상품은 아래 칸"""
    W, S = fx['w'], fx['shelves']; prio = [3, 4, 2, 5, 1, 6, 7] if S >= 7 else [2, 3, 1, 4, 5] if S == 5 else [2, 3, 1, 4]
    seq = []
    for gi in groups:
        by = collections.OrderedDict()
        for x in sorted(gi, key=lambda x: -x['q']): by.setdefault(x['b'], []).append(x)
        for b in sorted(by, key=lambda b: -sum(x['q'] for x in by[b])): seq += by[b]
    cap = S * W * 0.94; secs, cur, used = [], [], 0.0
    def place(sec):
        sh = {k: [] for k in range(1, S + 1)}; free = {k: W for k in sh}; bl = collections.OrderedDict()
        for x in sec: bl.setdefault((x['g'], x['b']), []).append(x)
        for (g, b), its in sorted(bl.items(), key=lambda kv: -sum(x['q'] for x in kv[1])):
            for x in its:
                on = [k for k in sh if any(y['b'] == b and y['g'] == g for y in sh[k])]
                nb = sorted({n for k in on for n in (k - 1, k + 1) if 1 <= n <= S and n not in on}, key=prio.index)
                o = on + nb + [k for k in prio if k <= S and k not in on and k not in nb]
                if x['w'] >= 9.5 and S >= 5: o = [S, S - 1] + [k for k in o if k not in (S, S - 1)]
                while True:
                    k = next((k for k in o if free[k] >= x['f'] * x['w'] - .01), None)
                    if k: sh[k].append(x); free[k] -= x['f'] * x['w']; break
                    if x['f'] > 1: x['f'] -= 1; continue
                    return None
        return sh
    def finish(sec):
        """칸에 다 안 들어가면 뒤쪽 상품을 다음 섹션으로 넘김 (넘치는 칸 0)"""
        rest = []
        while True:
            sh = place([dict(x) for x in sec])
            if sh: return sh, rest
            rest.insert(0, sec.pop())
    out, i = [], 0; pend = list(seq)
    while pend:
        cur, used = [], 0.0
        while pend and (not cur or used + pend[0]['f'] * pend[0]['w'] <= cap): x = pend.pop(0); cur.append(x); used += x['f'] * x['w']
        order = {id_: n for n, id_ in enumerate([(x['c'], x['l']) for x in cur])}
        sh, rest = finish(cur); pend = rest + pend; i += 1
        rows = [sorted(sh[k], key=lambda x: order[(x['c'], x['l'])]) for k in sorted(sh)]
        gs = []
        for x in cur:
            if x['g'] not in gs: gs.append(x['g'])
        for k, r in enumerate(rows):
            for j, x in enumerate(r): x['l'] = f'{prefix}{i:02d}-{k + 1}-{j + 1:02d}'
        out.append(dict(id=f'{prefix}-{i:02d}', groups=gs, shelves=rows))
    return out

index, search = [], []
for ci, (aisle, key, pre, title, strip, src, hm, gl) in enumerate(P):
    s = SRC[src]; d = {k: v for k, v in s.items() if k not in ('sections', 'slow')}
    d.update(key=key, dept=aisle, title=title or s['title'], strip=strip or s['strip'], hm=hm)
    d['sections'] = s['sections'] if gl == 'KEEP' else pack(pre, s['fixture'], [bucket[(ci, gi)] for gi in range(len(gl))])
    d['slow'] = SRC['OTHERDRY']['slow'] if key == 'FLOUR' else SRC[key]['slow'] if key in SRC else []
    xs = [x for b in d['sections'] for r in b['shelves'] for x in r]
    json.dump(d, open(D + key + '.json', 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
    search += [[x['c'], x['n'], x['l'], key] for x in xs]
    index.append(dict(key=key, title=d['title'], dept=aisle, fixture=s['fixture']['name'], sections=len(d['sections']), first=d['sections'][0]['id'], last=d['sections'][-1]['id'],
                      skus=len(xs), photos=sum(1 for x in xs if x.get('i')), strip_col=d['strip_col'], hm=hm))
json.dump(dict(version='v2-hmart', date='2026-12-22', categories=index), open(D + 'index.json', 'w', encoding='utf-8', newline=''), ensure_ascii=False, indent=1)
json.dump(search, open(D + 'search.json', 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
if os.path.exists(D + 'OTHERDRY.json'): os.remove(D + 'OTHERDRY.json')

# ── 검산: 상품 하나도 빠지거나 늘지 않음 · 칸 넘침 없음 · 위치 번호 중복 없음 ──
a = collections.Counter((x['c'], x['n'], x['q'], x.get('i')) for _, x in items); b = collections.Counter(); over = 0; shr = 0
F0 = collections.Counter(); 
for c in index:
    d = json.load(open(D + c['key'] + '.json', encoding='utf-8'))
    for s in d['sections']:
        for r in s['shelves']:
            if c['key'] not in keep and sum(x['f'] * x['w'] for x in r) > d['fixture']['w'] + .05: over += 1
            for x in r: b[(x['c'], x['n'], x['q'], x.get('i'))] += 1; shr += x['f']
assert a == b, 'SKU mismatch'; assert not over, over; L = [x[2] for x in search]; assert len(L) == len(set(L))
print('OK', len(items), 'items ·', sum(c['sections'] for c in index), 'sections · facings', sum(x['f'] for _, x in items), '->', shr)
print('다음: python scripts/planogram_fixed.py (사람이 정한 단별 진열표 적용)')
