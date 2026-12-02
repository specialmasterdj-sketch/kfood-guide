// build_core_order.js — CORE ITEMS ORDER CENTER 데이터 (2026-12-01 사장님)
//   "전체 지점의 top 500을 모두 종합해서 각 밴더별 TOP 500 오더센터 … 밴더들이 공통적으로 가지고 있는 아이템을
//    한 곳으로 모으지 않고 그냥 그대로 보존 — 어떤 제품이 안 왔을 경우 같은 제품을 다른 밴더에 요청해 볼 수 있게"
//
//   node scripts/build_core_order.js <kimchi-mart-order 폴더>
//   → planogram-std/data/core-order.json
//      { generated, vendors: { <vendor>: [ [pid, code, name, ko, size, price], ... ] }, photos: { <code>: <img id> } }
//   지점별 Top 500 목록·순위는 planogram-std/data/core.json 을 그대로 쓴다 (원본은 건드리지 않음).
//
// 연결 규칙 — 틀린 연결이 없는 것보다 나쁘다. 이름으로는 맞추지 않는다.
//   ① 바코드: 오더센터 카탈로그 UPC ↔ Top 500 바코드 (한쪽만 체크디지트가 붙은 경우는 체크디지트가 맞을 때만)
//   ② POS 품번: 플래노그램 데이터의 POS 벤더(v)+벤더 품번(vc) ↔ 같은 벤더 카탈로그의 품번(id)이 정확히 같을 때
//   ③ 기존 연결표 top500-map.json (2026-10-25 육안 검수분)
//   같은 제품이 여러 벤더에 있으면 벤더마다 그대로 둔다 (합치지 않음).
const fs = require('fs'), path = require('path'), vm = require('vm');
const KG = path.join(__dirname, '..');
const ORD = process.argv[2];
if (!ORD) { console.error('usage: node scripts/build_core_order.js <kimchi-mart-order dir>'); process.exit(1); }

const digits = s => String(s || '').replace(/\D/g, '').replace(/^0+/, '');
const checkDigit = body => { let s = 0; for (let i = 0; i < body.length; i++) s += (+body[body.length - 1 - i]) * (i % 2 ? 1 : 3); return (10 - s % 10) % 10; };

// Top 500 코어 — 다섯 지점 합집합
const core = JSON.parse(fs.readFileSync(path.join(KG, 'planogram-std/data/core-grocery1000.json'), 'utf8'));   // 2026-12-02 사장님: 지점별 그로서리 Top 1000 (재고 점검 top1000/ 과 같은 목록 — scripts/build_top1000.py)
const codes = new Set(); for (const l of Object.values(core.branches)) for (const r of l) codes.add(String(r[0]));
const top = new Map();                 // 정규화 바코드 → code
for (const c of codes) { const d = digits(c); if (d.length >= 8 && !top.has(d)) top.set(d, c); }
const topTrim = new Map(); for (const [d, c] of top) if (!topTrim.has(d.slice(0, -1))) topTrim.set(d.slice(0, -1), [c, d]);
function findTop(src){
  const d = digits(src); if (d.length < 8) return null;
  if (top.has(d)) return top.get(d);
  const body = d.slice(0, -1);
  if (top.has(body) && checkDigit(body) === +d.slice(-1)) return top.get(body);
  const t = topTrim.get(d); if (t && checkDigit(d) === +t[1].slice(-1)) return t[0];
  return null;
}

// 플래노그램 데이터 — code → POS 벤더·품번 (② 용)
const pos = new Map(), img = new Map(), catOf = new Map();
for (const f of fs.readdirSync(path.join(KG, 'planogram-std/data'))) {
  if (!/^[A-Z]+\.json$/.test(f)) continue;
  const j = JSON.parse(fs.readFileSync(path.join(KG, 'planogram-std/data', f), 'utf8')); const key = f.replace('.json', '');
  for (const s of j.sections || []) for (const sh of s.shelves || []) for (const x of sh)
    if (x && x.c && codes.has(String(x.c))) {
      if (x.v && x.vc && !pos.has(String(x.c))) pos.set(String(x.c), [x.v, x.vc]);
      if (x.i && !img.has(String(x.c))) img.set(String(x.c), x.i);
      if (!catOf.has(String(x.c))) catOf.set(String(x.c), key);
    }
}

// 오더센터 카탈로그 (build_top500_map.js 와 같은 방식으로 읽음)
function load(files){
  const ctx = { window: {}, console }; ctx.globalThis = ctx; ctx.self = ctx.window; vm.createContext(ctx);
  for (const f of files) {
    let src = fs.readFileSync(path.join(ORD, f), 'utf8');
    src = src.replace(/^\s*(const|let)\s+([A-Z_][A-Z0-9_]*)\s*=/gm, 'var $2 =');
    vm.runInContext(src, ctx, { filename: f });
  }
  return ctx;
}
const isProduct = o => o.id != null && (o.name || o.nameKr || o.en) && (o.size || o.packSize || o.unit || o.um || o.price != null || o.upc || o.barcode);
function walkAll(o, out, seen = new Set()){
  if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
  if (Array.isArray(o)) { o.forEach(x => walkAll(x, out, seen)); return; }
  if (isProduct(o)) out.push(o);
  for (const v of Object.values(o)) if (v && typeof v === 'object') walkAll(v, out, seen);
}
const lists = {};
{ const c = load(['products.js']); for (const [v, def] of Object.entries(c.VENDORS || {})) { lists[v] = []; walkAll(def, lists[v]); } }
{ const c = load(['hanmi_products.js', 'cj_products.js']); lists.wang = []; walkAll(c.window, lists.wang); walkAll(c.CJ_PRODUCTS, lists.wang); }
{ const c = load(['rheebros_products.js']); lists.rhee_full = []; walkAll(c.window, lists.rhee_full); }
{ const html = fs.readFileSync(path.join(ORD, 'wismettac.html'), 'utf8');
  const line = html.split(/\r?\n/).find(l => l.startsWith('const PRODUCTS = ['));
  if (line) lists.wismettac = JSON.parse(line.slice('const PRODUCTS = '.length).replace(/;\s*$/, '')); }
const byId = {}; for (const [v, l] of Object.entries(lists)) { byId[v] = new Map(); for (const p of l) if (!byId[v].has(String(p.id))) byId[v].set(String(p.id), p); }

const EXCLUDE = new Set(['wang:087703064522', 'well_luck:072810293606']);
const EXCLUDE_POS = new Set(['two_bros_food:HKT907', 'two_bros_food:KMN301', 'eastern_wine:3904']);
const POS2ORD = { 'JFC':'jfc', 'ASSI':'rhee_full', 'WISMETTAC':'wismettac', 'SEOULTRADING':'seoul_trading', 'SEOUL TRADING':'seoul_trading', 'EASTLAND':'eastland',
  'WANG HANMI':'wang', 'HANMI':'wang', 'CJ':'wang', 'LINK TRADING':'link', 'EASTERN WINE':'eastern_wine', 'WALONG':'walong', 'OCM':'ocm',
  'TWO BROS':'two_bros_food', 'WELL LUCK':'well_luck', 'FAF':'faf', 'HAITAI':'haitai', 'POCAS':'pocas', 'AAF IMPORT':'aaf' };
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, '');

const link = {};                       // vendor → Map(pid → code)
const put = (v, pid, code, how) => { const m = link[v] = link[v] || new Map(); if (!m.has(pid)) { m.set(pid, code); cnt[how]++; } };
const cnt = { barcode: 0, pos: 0, map: 0 };
// ①
for (const [v, l] of Object.entries(lists)) for (const p of l) for (const src of [p.upc, p.barcode, p.barcodeDisplay]) {
  if (!src) continue; if (EXCLUDE.has(v + ':' + String(src).replace(/\D/g, ''))) break;
  const c = findTop(src); if (c) { put(v, String(p.id), c, 'barcode'); break; }
}
// ②
{ const byCode = {}; for (const [v, l] of Object.entries(lists)) { byCode[v] = new Map(); for (const p of l) { const k = normCode(p.id); if (k.length >= 3 && !byCode[v].has(k)) byCode[v].set(k, p); } }
  for (const [c, [pv, vc]] of pos) {
    const ov = POS2ORD[String(pv).trim().toUpperCase()]; if (!ov || !byCode[ov]) continue;
    const k = normCode(vc); if (k.length < 3) continue;
    const p = byCode[ov].get(k); if (!p || EXCLUDE_POS.has(ov + ':' + p.id)) continue;
    put(ov, String(p.id), c, 'pos');
  } }
// ③
{ const m = JSON.parse(fs.readFileSync(path.join(ORD, 'top500-map.json'), 'utf8'));
  for (const [v, x] of Object.entries(m.vendors)) for (const [pid, item] of Object.entries(x)) {
    const c = findTop(String(item).slice(1)); if (c && byId[v] && byId[v].has(pid)) put(v, pid, c, 'map');
  } }

const vendors = {};
for (const [v, m] of Object.entries(link)) {
  vendors[v] = [...m].map(([pid, code]) => { const p = byId[v].get(pid) || {};
    return [pid, code, String(p.name || p.en || '').trim(), String(p.nameKr || p.kr || p.ko || '').trim(), String(p.size || p.packSize || p.unit || p.um || '').trim(), p.price != null && p.price !== '' ? +p.price || null : null]; });
}
// 사진 — 플래노그램(제품만 오린 흰 배경 사진, planogram-std/img/<i>.jpg)
const linkedCodes = new Set(Object.values(vendors).flatMap(l => l.map(r => r[1])));
const photos = {}; for (const c of codes) if (img.has(c)) photos[c] = img.get(c);   // 오더센터에 없는 코어 품목도 사진은 보여 준다
// 플래노그램에 없는 Top 1000 품목 사진 — Planogram_KimchiStandard_2026-11/_fill_1000.py 가 찾아 오려 넣은 것 (2026-12-02 "무조건 사진")
{ const pe = path.join(KG, 'planogram-std/data/photos-extra.json');
  if (fs.existsSync(pe)) { const extra = JSON.parse(fs.readFileSync(pe, 'utf8')), byNorm = {};
    for (const [k, id] of Object.entries(extra)) byNorm[digits(k)] = id;
    for (const c of codes) if (!photos[c] && byNorm[digits(c)]) photos[c] = byNorm[digits(c)]; } }
// 오더센터에 없는 코어 품목 분류 — 2026-12-01 사장님: "야채 과일은 같이 그리고 음식 제조 류는 맨 끝으로"
//   produce 야채·과일 · meat 정육 · seafood 수산 · drinks 음료·주류 · grocery 그 밖 · made 매장 제조(김밥·스시·반찬·김치·델리) 맨 끝
const SEC = { PRODUCE:'produce', MEAT:'meat', SEAFOOD:'seafood', FZSEAFOOD:'seafood', DRINKS:'drinks', ALCOHOL:'drinks', DELI:'made' };
const coreName = {}; for (const l of Object.values(core.branches)) for (const r of l) coreName[String(r[0])] = r[2];
function section(c){
  const n = String(coreName[c] || '').toUpperCase();
  if (/HOME ?MADE/.test(n)) return 'made';                              // 매장에서 만든 어묵 등 (냉동 칸에 있어도)
  if (catOf.has(c)) return SEC[catOf.get(c)] || 'grocery';             // 플래노그램 칸 기준 (DELI = 김밥·스시·반찬·김치·도시락)
  if (/KIMBAP|^SEASONED |FISHCAKE \(|BENTO|BANCHAN/.test(n)) return 'made';
  if (/MUSHROOM|SPROUT|CABBAGE|ONION|PEPPER \/|\/ ?LB$|\/ ?EA$/.test(n)) return 'produce';
  if (/BEEF|PORK|CHICKEN|GALBI|BRISKET/.test(n)) return 'meat';
  return 'grocery';
}
const sec = {}; for (const c of codes) if (!linkedCodes.has(c)) sec[c] = section(c);
const out = { generated: new Date().toISOString().slice(0, 10), vendors, photos, sec };
// 벤더 카탈로그 사진 (오더센터 상품 사진 — 바코드·품번으로 연결된 그 상품) → 사진 채우기 후보용 파일 (앱은 안 읽음)
{ const vimg = {}; for (const [v, m] of Object.entries(link)) for (const [pid, c] of m) { const p = byId[v].get(pid) || {}; const u = p.image || p.img || p.photo; if (u) (vimg[c] = vimg[c] || []).push([v, String(u)]); }
  fs.writeFileSync(path.join(KG, "..", "Planogram_KimchiStandard_2026-11", "data", "fill1000", "vendor_images.json"), JSON.stringify(vimg)); console.log("vendor images", Object.keys(vimg).length); }
fs.writeFileSync(path.join(KG, 'planogram-std/data/core-order.json'), JSON.stringify(out));
const linked = new Set(Object.values(vendors).flatMap(l => l.map(r => r[1])));
const nv = {}; for (const l of Object.values(vendors)) for (const c of new Set(l.map(r => r[1]))) nv[c] = (nv[c] || 0) + 1;
console.log('core codes', codes.size, '· linked', linked.size, '· multi-vendor', Object.values(nv).filter(n => n > 1).length, cnt);
for (const b of Object.keys(core.branches)) console.log(' ', b, core.branches[b].filter(r => linked.has(String(r[0]))).length, '/', core.branches[b].length);
for (const [v, l] of Object.entries(vendors)) console.log(' ', v, l.length);
