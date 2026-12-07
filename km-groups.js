/* km-groups.js — 오더센터처럼 보기 쉬운 부문 묶음 (2026-12-06 사장님)
   "라면, 냉동, 냉장, 소스류, 파우더 류, 하우스 웨어, 고기, 야채, 핫 푸드 등으로 나눠줘"
   expiry.html(유통기한 관리)·hollywood-route.html(Route to Las Olas ⛔ 탭)이 같이 쓴다.

   기준 순서
     1) 이름에 분명한 단어 (파우더·가루 — POS 에는 따로 카테고리가 없다)
     2) POS 카테고리 (products/<지점>.rows[].CATEGORY — 벨라 POS)
     3) 유통기한 앱에 저장된 카테고리 (스넥(캔디)·라면(누들)·냉장… 9칸)
     4) 이름 단어로 마지막 추정 → 그래도 없으면 '기타'
   결과는 유통기한 제품 기록에 grp 로 저장해 둔다 (Route 화면이 POS 목록 없이 바로 쓰게). */
(function(){
  var G = {
    ramen:  { ic:'🍜', ko:'라면·면',            en:'Ramen & noodles',     es:'Ramen y fideos' },
    snack:  { ic:'🍪', ko:'스낵·과자·빵',        en:'Snacks & bakery',      es:'Botanas y pan' },
    sauce:  { ic:'🥢', ko:'소스·양념·오일',      en:'Sauces & seasoning',   es:'Salsas y condimentos' },
    powder: { ic:'🥄', ko:'파우더·가루',         en:'Powder & flour',       es:'Polvos y harinas' },
    drink:  { ic:'🥤', ko:'음료·차',            en:'Drinks & tea',         es:'Bebidas y té' },
    alcohol:{ ic:'🍶', ko:'주류',               en:'Alcohol',              es:'Licores' },
    cold:   { ic:'🧊', ko:'냉장 (떡·두부·유제품)', en:'Refrigerated',        es:'Refrigerados' },
    kimchi: { ic:'🥬', ko:'김치·반찬',           en:'Kimchi & banchan',     es:'Kimchi y banchan' },
    frozen: { ic:'❄️', ko:'냉동',               en:'Frozen',               es:'Congelados' },
    canned: { ic:'🥫', ko:'통조림',             en:'Canned',               es:'Enlatados' },
    rice:   { ic:'🍚', ko:'쌀·곡류',            en:'Rice & grains',        es:'Arroz y granos' },
    dry:    { ic:'📦', ko:'드라이·김·건어물',     en:'Dry goods & seaweed',  es:'Secos y algas' },
    house:  { ic:'🏠', ko:'하우스웨어·생활',      en:'Housewares & beauty',  es:'Hogar y belleza' },
    meat:   { ic:'🥩', ko:'고기',               en:'Meat',                 es:'Carne' },
    produce:{ ic:'🥕', ko:'야채·과일',           en:'Produce',              es:'Frutas y verduras' },
    fish:   { ic:'🐟', ko:'생선·해산물',          en:'Seafood',              es:'Mariscos' },
    hot:    { ic:'🍱', ko:'핫푸드·델리·스시',      en:'Hot food, deli & sushi', es:'Comida caliente y sushi' },
    etc:    { ic:'🗂', ko:'기타',               en:'Other',                es:'Otros' }
  };
  var ORDER = ['ramen','snack','sauce','powder','drink','alcohol','cold','kimchi','frozen','canned','rice','dry','house','meat','produce','fish','hot','etc'];

  function byName(n){
    n = String(n || '').toUpperCase();
    if (/POWDER|FLOUR|STARCH|가루|분말|PANCAKE MIX|FRYING MIX|BATTER MIX|BREAD ?CRUMB|PANKO|DASHIDA|MSG\b|YEAST/.test(n) && !/NOODLE|VERMICELLI|GLASS/.test(n)) return 'powder';
    if (/KIMBAP|GIMBAP|BENTO|LUNCH ?BOX|HOME ?MADE|BIBIB|DOSIRAK/.test(n)) return 'hot';
    return '';
  }
  function byNameLast(n){
    n = String(n || '').toUpperCase();
    if (/RAMEN|RAMYUN|NOODLE|UDON|SOBA|MYUN|PHO\b|VERMICELLI|PASTA|BULDAK|BUDAK|CARBONARA|MENRAKU|JJAPA|NEOGURI/.test(n)) return 'ramen';
    if (/CHIP|COOKIE|CRACKER|SNACK|CANDY|CHOCO|BISCUIT|WAFER|JELLY|GUM\b|PIE\b|CAKE|BREAD/.test(n)) return 'snack';
    if (/SAUCE|PASTE|GOCHUJANG|DOENJANG|SOY|DRESSING|MARINADE|VINEGAR|OIL\b|SYRUP|SEASONING|MAYO/.test(n)) return 'sauce';
    if (/JUICE|DRINK|SODA|WATER|TEA\b|COFFEE|LATTE|POWERADE|GATORADE|COLA|MILK\b|JUGO/.test(n)) return 'drink';
    if (/SOJU|BEER|WINE|SAKE|MAKGEOLLI|LIQUOR/.test(n)) return 'alcohol';
    if (/KIMCHI|BANCHAN|PICKLE/.test(n)) return 'kimchi';
    if (/TOFU|RICE ?CAKE|TTEOK|YOGURT|CHEESE|EGG/.test(n)) return 'cold';
    if (/FROZEN|DUMPLING|MANDU|ICE ?CREAM/.test(n)) return 'frozen';
    if (/RICE\b|GRAIN|BEAN|OAT/.test(n)) return 'rice';
    if (/DRIED|FERN|BRACKEN|SEAWEED|LAVER|ANCHOV|고사리|건조/.test(n)) return 'dry';
    if (/CLEANS|SHAMPOO|SOAP|LOTION|CREAM\b|MASK|TISSUE|DETERGENT|TOOTH|BRUSH|CUP\b|BOWL|PLATE|CHOPSTICK|TOY/.test(n)) return 'house';
    if (/BEEF|PORK|CHICKEN|MEAT|BULGOGI|GALBI|SAMGYUP/.test(n)) return 'meat';
    if (/FISH|SHRIMP|SQUID|CLAM|OCTOPUS|SALMON|TUNA|MACKEREL|CRAB|SEAFOOD/.test(n)) return 'fish';
    return '';
  }
  function byPos(c, name){
    c = String(c || '').toUpperCase();
    if (!c) return '';
    // POS 의 '냉장 면·떡' 칸에 봉지라면이 섞여 있다 (예: KSF SPICY BEEF FLAVOR 5PK) — 이름이 라면이면 라면
    if (/REFRIGERATED-NOODLES/.test(c) && /RAMEN|RAMYUN|CUP NOODLE|BOWL NOODLE|INSTANT|FLAVOR \d+ ?PK|\d+ ?PK FLAVOR/.test(String(name || '').toUpperCase())) return 'ramen';
    if (/SUSHI|READY-TO-EAT|BOBA/.test(c)) return /BOBA/.test(c) ? 'drink' : 'hot';
    if (/MEAT/.test(c)) return 'meat';
    if (/^SEAFOOD/.test(c)) return 'fish';
    if (/VEGETABLE|FRUIT/.test(c)) return 'produce';
    if (/KIMCHI|BANCHAN/.test(c)) return 'kimchi';
    if (/FROZEN|ICE CREAM/.test(c)) return 'frozen';
    if (/REFRIGERATED|DAIRY/.test(c)) return 'cold';
    if (/RAMEN|^NOODLE/.test(c)) return 'ramen';
    if (/PASTE|SAUCE|MARINADE|OIL|SEASONING|VINGER|VINEGAR|SYRUP/.test(c)) return 'sauce';
    if (/SNACK|CANDY|BAKERY/.test(c)) return 'snack';
    if (/ALCOHOL/.test(c)) return 'alcohol';
    if (/DRINK|TEA|BEVERAGE/.test(c)) return 'drink';
    if (/CANNED/.test(c)) return 'canned';
    if (/RICE|GRAIN/.test(c)) return 'rice';
    if (/SEAWEED|DRY/.test(c)) return 'dry';
    if (/KITCHEN|HEALTH|BEAUTY|HOUSE|LIVING|TAX PROD/.test(c)) return 'house';
    return '';
  }
  var APP = { '라면(누들)':'ramen', '스넥(캔디)':'snack', '소스':'sauce', '음료수':'drink', '냉장':'cold', '냉동':'frozen', '캔류':'canned', '드라이제품':'dry' };
  // name, POS 카테고리(없으면 ''), 앱 카테고리
  function of(name, posCat, appCat){
    return byName(name) || byPos(posCat, name) || APP[appCat] || byNameLast(name) || 'etc';
  }
  function label(k, lang){ var g = G[k] || G.etc; return g.ic + ' ' + (g[lang] || g.ko); }
  window.KMGroups = { G: G, ORDER: ORDER, of: of, label: label };
})();
