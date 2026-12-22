# 🚚 지점간 배송 '오늘 요청' 의 아이콘 목록 + 이름 검색용 상품 목록 (2026-12-22 사장님)
#   고기 = 지난 배송 기록에서 자주 보낸 품목 · 사진은 Full 플래노그램 사진. 실행: python scripts/build_truck_items.py
import json
D = 'planogram-std/data/'
rd = lambda k: [x for s in json.load(open(D + k + '.json', encoding='utf-8'))['sections'] for r in s['shelves'] for x in r]
P = {k: sorted(rd(k), key=lambda x: -x['q']) for k in ('MEAT', 'SEAFOOD', 'DELI', 'PRODUCE')}
def im(cat, pre):
    for x in P[cat]:
        if x.get('i') and x['n'].upper().startswith(pre): return [x['i'], x['n']]   # 사진, POS 이름(판매가 찾기용)
    raise SystemExit('사진 없음: ' + pre)
C = [
 ('beef', '🥩', ['소고기', 'Beef', 'Res'], 'MEAT', [
  ('Beef chuck top blade', '윗등심', 'FRESH BEEF CHUCK TOP BLADE'), ('Ribeye bulgogi', '꽃등심 불고기', 'FRESH BEEF RIBEYE BULGOGI'), ('Beef LA galbi', 'LA갈비', 'BEEF LA GALBI'),
  ('Beef short rib bone', '갈비뼈', 'BEEF SHORT RIB BONE'), ('Ground beef', '소고기 간 것', 'GROUND BEEF'), ('Shabu ribeye', '꽃등심 샤브', 'BEEF SHAV SHAV RIBEYE'), ('Brisket (chadol)', '차돌박이', 'BEEF BRISKET'),
  ('Marinated beef bulgogi', '양념 소불고기', 'MARINATED BEEF BULGOGI'), ('Ribeye steak', '꽃등심 스테이크', 'FRESH BEEF RIBEYE STEAK'), ('Stew beef', '국거리', 'FRESH MIXED BEEF FOR STEW'), ('Oxtail', '소꼬리', 'BEEF OX TAIL'), ('Soup bone (sagol)', '사골', 'BEEF SOUP BONE')]),
 ('pork', '🐷', ['돼지고기', 'Pork', 'Cerdo'], 'MEAT', [
  ('Pork shoulder bulgogi', '돼지 불고기감', 'PORK SHOULDER SHAV'), ('Ground pork', '돼지고기 간 것', 'GROUND PORK'), ('Pork belly thick', '삼겹살 두꺼운 것', 'FRESH PORK BELLY THICK'), ('Pork belly thin', '삼겹살 얇은 것', 'FRESH PORK BELLY THIN'),
  ('Pork belly for soup', '찌개용 삼겹살', 'FRESH PORK BELLY BIG'), ('Baby back ribs', '등갈비', 'FRESH PORK BABY BACK'), ('Spare rib cut', '돼지갈비 자른 것', 'FRESH PORK SPARE RIB'), ('Shabu pork belly', '대패 삼겹살', 'PORK BELLY SHAV SHAV'),
  ('Marinated pork bulgogi', '양념 돼지불고기', 'MARINATED PORK BULGOGI'), ('Samgyubsal combo', '삼겹살 콤보', 'PORK BELLY SAMGYUBSAL COMBO'), ('Pork shoulder steak', '목살', 'FRESH PORK SHOULDER STEAK'), ('Pork neck bone', '돼지 등뼈', 'PORK NECK BONE')]),
 ('chicken', '🍗', ['닭고기', 'Chicken', 'Pollo'], 'MEAT', [
  ('Chicken party wings', '닭날개', 'CHICKEN WING'), ('Chicken breast', '닭가슴살', 'CHICKEN BREAST'), ('Chicken thigh', '닭다리살', 'CHICKEN THIGH'), ('Chicken drumstick', '닭봉', 'CHICKEN DRUMSTICK'), ('Chicken tender', '닭안심', 'CHICKEN TENDER'),
  ('Shabu chicken', '닭 샤브', 'CHICKEN BREAST SHAV'), ('Leg quarter', '닭 통다리', 'CHICKEN LEG QUARTER'), ('Ground chicken', '닭고기 간 것', 'GROUND CHICKEN')]),
 ('fish', '🐟', ['수산', 'Seafood', 'Mariscos'], 'SEAFOOD', [
  ('Salmon (sushi)', '연어 횟감', 'SALMON SUSHI'), ('Tuna saku', '참치 사쿠', 'YELLOWFIN TUNA SAKU'), ('Eel (unagi)', '장어', 'ROASTED UNAGI'), ('Mackerel', '고등어', 'MACKEREL'), ('Pompano', '병어', 'GOLDEN POMPANO'), ('Squid', '오징어', 'K-SQUID'),
  ('Shrimp headless', '새우', 'HEADLESS SHRIMP'), ('Mussels', '홍합', 'GREENLAND MUSSELS'), ('Crab meat (imitation)', '게맛살', 'IMITATION CRAB'), ('Fish cake', '어묵', 'HOMEMADE FISH CAKE'), ('Salmon roe', '연어알', 'SALMON ROE'), ('Masago', '마사고', 'MASAGO ROE')]),
 ('food', '🍱', ['음식', 'Food', 'Comida'], 'DELI', [
  ('Kimbap Korea', '김밥', 'KIMBAP-KOREA'), ('Kimbap tuna mayo', '참치마요 김밥', 'KIMBAP (TUNA MAYO)'), ('Kimbap spicy tuna', '매운참치 김밥', 'KIMBAP (SPICY TUNA)'), ('Kimbap spam', '스팸 김밥', 'KIMBAP (SPAM)'), ('Kimbap beef', '소고기 김밥', 'KIMBAP BEEF'), ('Triangle kimbap', '삼각김밥', 'TRIANGLE KIMBAP'),
  ('Bibimbap dosirak', '비빔밥 도시락', 'BIBIMBAP DOSIRAC'), ('Japchae', '잡채', 'JAPCHAE STIR'), ('Tteokbokki', '떡볶이', 'RICE CAKE TTEOKBOKKI'), ('Fried chicken bento', '치킨 도시락', 'FRIED CHICKEN & RICE'), ('Salmon avocado roll', '연어 아보카도 롤', 'SALMON AVOCADO ROLL'), ('Dumpling', '만두', 'BEEF DUMPLING')]),
 ('banchan', '🥬', ['김치·반찬', 'Kimchi & Banchan', 'Kimchi y Banchan'], 'DELI', [
  ('Kimchi small', '김치 소', 'KIMCHI (SMALL)'), ('Kimchi regular', '김치 중', 'KIMCHI (REGULAR)'), ('Kimchi large', '김치 대', 'KIMCHI (LARGE)'), ('Cucumber kimchi', '오이김치', 'CUCUMBER KIMCHI'), ('Radish kimchi', '깍두기', 'K RADISH KIMCHI'), ('Seaweed salad', '해초 무침', 'SEAWEED SALAD'),
  ('Seasoned fish cake', '어묵 볶음', 'FISHCAKE SEASONED'), ('Seasoned anchovy', '멸치 볶음', 'SEASONED ANCHOVY'), ('Seasoned squid', '오징어채', 'SEASONED SQUID'), ('Pickled radish', '무말랭이', 'RADISH PICKLED'), ('Garlic stem', '마늘쫑', 'SEASONED GARLIC STEM'), ('Seasoned octopus', '낙지 젓갈', 'OCTOPUS SEASONED')]),
]
cats = [dict(id=i, ic=ic, n=n, items=[[en, ko] + im(cat, pre) for en, ko, pre in its]) for i, ic, n, cat, its in C]
seen, prod = set(), []
for x in P['PRODUCE']:
    n = x['n'].split('/')[0].strip().capitalize()
    if x['n'].upper().startswith(('KFOOD', 'MUNG BEAN')): continue   # 같은 물건 두 번 안 보이게
    if x.get('i') and n not in seen and len(prod) < 16: seen.add(n); prod.append([n, '', x['i'], x['n']])
cats.append(dict(id='produce', ic='🥦', n=['야채·과일', 'Produce', 'Verduras'], items=prod))
E = lambda en, ko, e: [en, ko, 'e:' + e]
cats.append(dict(id='supply', ic='🧻', n=['매장 용품', 'Supplies', 'Suministros'], items=[E('Garbage bag', '쓰레기봉투', '🗑️'), E('Shopping bag', '쇼핑백', '🛍️'), E('Gloves', '장갑', '🧤'), E('Paper towel', '페이퍼타월', '🧻'), E('Napkins', '냅킨', '🧻'),
  E('Chopsticks', '젓가락', '🥢'), E('Spoon / fork', '숟가락·포크', '🥄'), E('Food container', '음식 용기', '🍱'), E('Meat tray', '고기 트레이', '🥩'), E('Plastic wrap', '랩', '📦'), E('Price label roll', '가격 라벨', '🏷️'), E('Register paper roll', '영수증 용지', '🧾')]))
best = {}
for c in json.load(open(D + 'index.json', encoding='utf-8'))['categories']:
    for x in rd(c['key']):
        if x['n'] not in best or x['q'] > best[x['n']][0]: best[x['n']] = (x['q'], x.get('i') or '')
al = [[n, i] for n, (q, i) in sorted(best.items(), key=lambda t: -t[1][0])]
w = lambda f, o: json.dump(o, open(f, 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':'))
w('km-truck-items.json', cats); w('km-truck-all.json', al)
print([(c['id'], len(c['items'])) for c in cats], len(al), [p[0] for p in prod])
