/* 🧾 지점간 배송 완료 인보이스 (2026-12-22 사장님: "배송 담당이 각 지점에 어떤 제품이 배송 완료됐는지 남기고, 언제든 열어 보고 지점간 회계 정산")
   · 저장 dispatch/lasolas/invoices/{YYYY-MM}/{id} = { no, date, from, to, driver, recv, note, lines:[{n,img|u|t,qty,unit,src}], by, at, hist, void }
   · 한 장 = 보낸 지점 → 받은 지점. 지우지 않고 '취소' 표시만, 고치면 고친 기록이 남는다
   · lines[].p = 단가(달러). 금액은 누구나 본다 (2026-12-22 사장님 "다 봐야해 누구든" — 이 배송 인보이스만. 매출·급여 등은 그대로 세 분만)
   · 단가 = 보낸 지점의 벨라 POS 판매가를 자동으로 (km-pos-price.js). POS 에 없으면 지난 인보이스 값, 그것도 없으면 손으로. 원가(COST)는 쓰지 않는다
   · ap: 1 지난 인보이스 · 2 POS · 0 손으로. 저장은 pos:1 (POS 값) */
(function(){
  'use strict';
  var UN = ['EA','BOX','LB','BAG'], CODE = { 'HOLLYWOOD':'HW','PEMBROKE PINES':'PP','CORAL SPRINGS':'CS','LAS OLAS':'LO','MIAMI':'MI' };
  function has(l){ return l.p !== undefined && l.p !== null && l.p !== '' && isFinite(+l.p) && +l.p >= 0; }
  function amt(l){ return has(l) ? Math.round((+l.qty || 0) * +l.p * 100 + 1e-6) / 100 : 0; }
  function usd(n){ return (n < 0 ? '-' : '') + '$' + Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function total(ls){ return Math.round((ls || []).reduce(function(s, l){ return s + amt(l); }, 0) * 100) / 100; }
  function noP(ls){ return (ls || []).filter(function(l){ return !has(l); }).length; }
  function price(s){ s = String(s).replace(/[$\s]/g, ''); return s.indexOf('.') < 0 && /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, ''); }
  // 두 지점씩 서로 보낸 금액을 상계: owe 가 pay 에게 net 만큼 줄 것
  function net(list){ var m = {}; list.forEach(function(v){ if (v.void) return; var ab = [v.from, v.to].sort(), k = ab.join('|'), x = m[k] = m[k] || { a:ab[0], b:ab[1], ab:0, ba:0, noP:0 }; x[v.from === x.a ? 'ab' : 'ba'] += total(v.lines); x.noP += noP(v.lines); });
    return Object.keys(m).sort().map(function(k){ var x = m[k], d = Math.round((x.ab - x.ba) * 100) / 100; return { a:x.a, b:x.b, ab:Math.round(x.ab * 100) / 100, ba:Math.round(x.ba * 100) / 100, noP:x.noP, net:Math.abs(d), owe:d > 0 ? x.b : d < 0 ? x.a : '', pay:d > 0 ? x.a : d < 0 ? x.b : '' }; }); }
  function last(list, n, unit){ n = String(n || '').trim().toUpperCase(); var b = null, at = 0; if (!n) return ''; list.forEach(function(v){ if (!v.void) (v.lines || []).forEach(function(l){ if (has(l) && l.unit === unit && String(l.n).trim().toUpperCase() === n && (v.at || 0) >= at) { at = v.at || 0; b = l.p; } }); }); return b == null ? '' : b; }
  // 정산표: 보낸 곳 → 받은 곳 → 물건별 수량 (단위가 다르면 따로, 취소한 것 제외)
  function sum(list){ var m = {}; list.forEach(function(v){ if (v.void) return; (v.lines || []).forEach(function(l){ var n = String(l.n || '').trim(), k = [v.from, v.to, n.toUpperCase(), l.unit].join('|'); if (!m[k]) m[k] = { from:v.from, to:v.to, n:n, unit:l.unit, qty:0, amt:0, noP:0, inv:[] }; m[k].amt = Math.round((m[k].amt + amt(l)) * 100) / 100; if (!has(l)) m[k].noP++; m[k].qty = Math.round((m[k].qty + (+l.qty || 0)) * 1000) / 1000; if (m[k].inv.indexOf(v.no) < 0) m[k].inv.push(v.no); }); });
    return Object.keys(m).sort().map(function(k){ return m[k]; }); }
  function check(f){ if (!f.from || !f.to) return 'store'; if (f.from === f.to) return 'same'; if (!f.driver) return 'driver'; if (!f.lines.length) return 'empty'; for (var i = 0; i < f.lines.length; i++) { if (!String(f.lines[i].n || '').trim()) return 'name'; if (!(+f.lines[i].qty > 0)) return 'qty'; if (f.lines[i].p !== undefined && f.lines[i].p !== null && f.lines[i].p !== '' && !has(f.lines[i])) return 'price'; } return ''; }
  function csv(list){ var q = function(s){ s = String(s == null ? '' : s); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, o = [['Invoice','Date','From','To','Item','Qty','Unit','Unit price','Amount','Price from','Driver','Received by','Note']];
    list.forEach(function(v){ if (!v.void) (v.lines || []).forEach(function(l){ o.push([v.no, v.date, v.from, v.to, l.n, +l.qty, l.unit, has(l) ? +l.p : '', has(l) ? amt(l) : '', !has(l) ? '' : l.pos ? 'Vela POS' : 'Typed', v.driver, v.recv || '', v.note || '']); }); }); return '\ufeff' + o.map(function(r){ return r.map(function(c){ return typeof c === 'number' ? c : q(c); }).join(','); }).join('\r\n'); }
  function newNo(date, to, used){ var b = 'SD-' + date.slice(2).replace(/-/g, '') + '-' + (CODE[to] || 'XX') + '-', i = 1; while (used.indexOf(b + i) >= 0) i++; return b + i; }
  window.KMInv = { net:net, last:last, total:total, price:price, usd:usd, sum:sum, check:check, csv:csv, newNo:newNo };
  if (typeof document === 'undefined' || !document.getElementById('secInv')) return;

  var MON = '', DATA = {}, PREV = [], OFF = null, OK = false, ERR = false, F = null, FIL = '', TAB = 'list';
  var $ = function(i){ return document.getElementById(i); }, SH = KMTruck.SHOPS;
  function today(){ return KMDelivery.dayKey(Date.now()); }
  function role(){ try { return String((JSON.parse(localStorage.getItem('chat.me')) || {}).role || '').toUpperCase(); } catch(e){ return ''; } }
  function mine(v){ return /^(OWNER|EXECUTIVE)$/.test(role()) || (isDrv() && v.by === meName()); }
  function all(){ return Object.keys(DATA).map(function(k){ return Object.assign({ id:k }, DATA[k]); }).filter(function(v){ return v.no; }).sort(function(a, b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at; }); }
  // 지난달 단가도 이어 쓰도록 한 번만 읽는다
  function prev(){ if (prev.on || !FB) return; prev.on = 1; var p = today().split('-'), y = +p[0], m = +p[1] - 1; if (!m) { m = 12; y--; } FB.get(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + y + '-' + ('0' + m).slice(-2))).then(function(s){ var d = s.val() || {}; PREV = Object.keys(d).map(function(k){ return d[k]; }); if (F && !F.wait) { fill(); F.lines.forEach(part); } }).catch(function(){ prev.on = 0; }); }
  function known(l){ return last(PREV.concat(all()), l.n, l.unit); }
  function fill(){ F.lines.forEach(function(l){ if (!has(l) && !l.p) { var k = known(l); if (k !== '') { l.p = k; l.ap = 1; } } }); }
  // POS 판매가 넣기: 손으로 적은 단가는 건드리지 않는다. 단위가 POS 와 다르면(박스 등) 넣지 않고 보여만 준다
  function posName(n){ var u = String(n).trim().toUpperCase(), r = n; (KMTruck.ui.cats() || []).forEach(function(c){ c.items.forEach(function(x){ if (x[3] && x[0].toUpperCase() === u) r = x[3]; }); }); return r; }
  function setPos(l){ var x = l.px; if (!x || x.many || !x.p || (has(l) && !l.ap)) return; if (x.u === l.unit) { l.p = x.p; l.ap = 2; } else if (l.ap === 2) { l.p = known(l); l.ap = l.p !== '' ? 1 : 0; } }
  function pos(){ if (!F || !window.KMPos) return; F.lines.forEach(function(l){ var k = F.from + '|' + l.n; if (!String(l.n).trim() || !F.from || l.pk === k) return; l.pk = k; l.px = null; if (l.ap === 2) { l.p = ''; l.ap = 0; } l.sv = 0;
    (l.bc ? KMPos.scan(l.bc, F.from) : KMPos.price(posName(l.n), F.from)).then(function(x){ if (!F || l.pk !== k) return; l.px = x || { no:1 }; if (x && l.nu && x.u) { l.unit = x.u; } l.nu = 0; if (x) setPos(l); part(l); }, function(){ if (l.pk === k) { l.pk = ''; l.px = { err:1 }; part(l); } }); }); }
  function part(l){ var i = F ? F.lines.indexOf(l) : -1, e = i >= 0 && document.querySelector('[data-lp="' + i + '"]'); if (!e) return; if (document.activeElement !== e) e.value = l.p == null ? '' : l.p; document.querySelector('[data-la="' + i + '"]').textContent = has(l) ? usd(amt(l)) : '-'; document.querySelector('[data-un="' + i + '"]').textContent = l.unit; document.querySelector('[data-lh="' + i + '"]').innerHTML = hint(l); tot(); if (l.ap === 2 && !l.sv) { l.sv = 1; touch(); } }
  var BAR = '<svg viewBox="0 0 24 18" width="24" height="18"><path fill="currentColor" d="M1 1h2v16H1zM5 1h1v16H5zM8 1h3v16H8zM13 1h1v16h-1zM16 1h2v16h-2zM20 1h1v16h-1zM22 1h1v16h-1z"/></svg>';
  function hint(l){ var x = l.px || {}, s = function(p, u){ return usd(p) + (u ? '/' + u : ''); };
    if (l.was && !l.ty && has(l)) return '✅ ' + L3('벨라 POS 판매가','Vela POS price','Precio Vela POS');
    if (x.many && l.ap === 2 && has(l)) return '✅ ' + L3('벨라 POS 판매가 ','Vela POS price ','Precio Vela POS ') + s(l.p);
    if (x.many) return '⚠️ ' + L3('POS 가격이 여러 개: ','POS has several prices: ','Varios precios en POS: ') + x.many.map(function(p){ return '<button data-inv="mp" data-i="' + F.lines.indexOf(l) + '" data-v="' + p + '">' + usd(p) + '</button>'; }).join(' ');
    if (x.p) return l.ap === 2 && has(l) ? '✅ ' + L3('벨라 POS ','Vela POS ','Vela POS ') + s(x.p, x.u) + ' · ' + esc(String(x.d).slice(5).replace('-', '/')) : 'POS ' + s(x.p, x.u) + (x.u !== l.unit ? L3(' · 단위가 달라 직접 입력',' · different unit, type the price',' · otra unidad, escriba el precio') : L3(' · 직접 입력한 단가',' · typed price',' · precio escrito'));
    if (l.ap === 1 && has(l)) return L3('지난 인보이스 단가','Price from last invoice','Precio de la última factura');
    if (x.err) return '⚠️ ' + L3('POS 가격을 못 읽었습니다','Could not read the POS price','No se pudo leer el precio');
    return x.no && !has(l) ? '⚠️ ' + L3('POS 에 없는 이름','Not in POS','No está en POS') + ' <button data-inv="rs" data-i="' + F.lines.indexOf(l) + '">' + BAR + ' ' + L3('스캔','Scan','Escanear') + '</button>' : ''; }
  function show(){ return all().filter(function(v){ return !FIL || v.from === FIL || v.to === FIL; }); }
  function sub(m){ if (!FB || (m === MON && OFF)) return; if (OFF) OFF(); MON = m; DATA = {}; OK = ERR = false; OFF = FB.onValue(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + m), function(s){ DATA = s.val() || {}; OK = true; draw(); if (!F) { resume(); return; } if (F.wait) { load(F.date, F.from, F.to, F.want); return; } var r = F.id && DATA[F.id]; if (r && r.void) { var vid = F.id; F = null; DIRTY = false; doc(vid); return; } if (r && !DIRTY && !WAITW && !KMScan.on() && r.up !== F.up && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) { F = Object.assign(clone(r), { id:F.id }); lines(); } }, function(e){ console.warn('[inv]', e && e.message); OFF = null; ERR = true; draw(); if (F && F.wait) form(); }); draw(); }
  function opt(a, v, first){ return (first != null ? '<option value="">' + first + '</option>' : '') + a.map(function(b){ return '<option' + (b === v ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join(''); }
  function months(){ var o = [], p = today().split('-'), y = +p[0], m = +p[1]; while (o.length < 24 && (y > 2026 || m >= 12)) { o.push(y + '-' + ('0' + m).slice(-2)); if (--m < 1) { m = 12; y--; } } return o; }
  function num(n){ return String(Math.round(n * 1000) / 1000); }

  function draw(){
    $('secInvT').textContent = '🧾 ' + L3('배송 완료 인보이스','Delivery invoices','Facturas de entrega') + (OK && all().length ? ' (' + all().filter(function(v){ return !v.void; }).length + ')' : '');
    var h = isDrv() ? '<div class="xl">' + L3('오늘 배송, 지점을 누르고 이어서 적으세요','Today: tap a store and keep adding','Hoy: toque una tienda y siga agregando') + '</div><div class="xd">' + SH.map(function(b){ var n = 0, s = 0; all().forEach(function(v){ if (!v.void && v.date === today() && v.to === b) { n += (v.lines || []).length; s += total(v.lines); } }); return '<button data-inv="new" data-to="' + b + '" class="' + (n ? 'on' : '') + '"><b>' + b + '</b><span>' + (n ? n + L3('품목',' items',' art.') + (s ? ' · ' + usd(s) : '') : '➕') + '</span></button>'; }).join('') + '</div>' : '';
    h += '<div class="inv-f"><select id="invMon">' + opt(months(), MON) + '</select><select id="invFil">' + opt(SH, FIL, L3('모든 지점','All stores','Todas')) + '</select></div><div class="inv-tabs"><button data-inv="list" class="' + (TAB === 'list' ? 'on' : '') + '">' + L3('인보이스','Invoices','Facturas') + '</button><button data-inv="sum" class="' + (TAB === 'sum' ? 'on' : '') + '">' + L3('월 정산표','Monthly totals','Totales del mes') + '</button></div>';
    var v = show();
    if (ERR) h += '<div class="tn">⚠️ ' + L3('불러오지 못했습니다. 화면을 새로 열어 주세요.','Could not load. Please reopen this page.','No se pudo cargar. Abra de nuevo.') + '</div>'; else if (!OK) h += '<div class="tn">⏳</div>';
    else if (!v.length) h += '<div class="tn">' + L3('이 달 인보이스가 없습니다','No invoices this month','Sin facturas este mes') + '</div>';
    else if (TAB === 'list') h += v.map(function(x){ return '<button class="inv-r' + (x.void ? ' vd' : '') + '" data-inv="open" data-id="' + esc(x.id) + '"><b>' + esc(x.from) + ' → ' + esc(x.to) + '</b><span>' + esc(x.date.slice(5).replace('-', '/')) + ' · ' + esc(x.no) + ' · ' + (x.lines || []).length + L3('품목',' items',' art.') + ' · ' + (total(x.lines) ? usd(total(x.lines)) + ' · ' : '') + esc(x.driver) + (x.void ? ' · ' + L3('취소됨','VOID','ANULADA') : '') + '</span></button>'; }).join('');
    else { h += net(v).map(function(x){ return '<div class="inv-n"><b>' + (x.net ? L3('💵 ' + esc(x.owe) + '이(가) ' + esc(x.pay) + '에 줄 돈', '💵 ' + esc(x.owe) + ' owes ' + esc(x.pay), '💵 ' + esc(x.owe) + ' debe a ' + esc(x.pay)) + '<br>' + usd(x.net) : esc(x.a) + ' = ' + esc(x.b) + '<br>' + L3('서로 줄 돈 없음','Nothing owed','Nada pendiente')) + '</b><span>' + L3('📦 ' + esc(x.a) + '이(가) 보낸 물건 ', '📦 Sent by ' + esc(x.a) + ' ', '📦 Enviado por ' + esc(x.a) + ' ') + usd(x.ab) + '<br>' + L3('📦 ' + esc(x.b) + '이(가) 보낸 물건 ', '📦 Sent by ' + esc(x.b) + ' ', '📦 Enviado por ' + esc(x.b) + ' ') + usd(x.ba) + '</span>' + (x.noP ? '<em>⚠️ ' + L3('단가 없는 물건 ' + x.noP + '개는 빠져 있습니다', x.noP + ' item(s) without a price are not included', x.noP + ' artículo(s) sin precio no incluidos') + '</em>' : '') + '</div>'; }).join('');
      var gl = '', S = sum(v), gt = {}; S.forEach(function(r){ var g = r.from + ' → ' + r.to; gt[g] = (gt[g] || 0) + r.amt; }); h += S.map(function(r){ var g = r.from + ' → ' + r.to, o = g !== gl ? '<div class="inv-g">' + esc(g) + '<span>' + usd(gt[g]) + '</span></div>' : ''; gl = g; return o + '<div class="inv-s"><span>' + esc(r.n) + '</span><b>' + num(r.qty) + ' ' + esc(r.unit) + '<i>' + (r.amt || !r.noP ? usd(r.amt) : '') + (r.noP ? ' ⚠️' : '') + '</i></b></div>'; }).join(''); }
    if (OK && v.length) h += '<div class="inv-f"><button data-inv="csv">📥 ' + L3('엑셀 파일','Excel file','Archivo Excel') + '</button><button data-inv="print">🖨 ' + L3('인쇄','Print','Imprimir') + '</button></div>';
    $('invBox').innerHTML = h;
  }

  // 자동으로 불러올 것: 픽업 누른 요청 + 실었음 누른 Route 물건 (이미 인보이스에 있는 것 제외)
  function auto(to){
    var used = {}, o = [], A = KMTruck.ui.all(); all().forEach(function(v){ if (!v.void && !(F && v.id === F.id)) (v.lines || []).forEach(function(l){ if (l.src) used[l.src] = 1; }); });
    Object.keys(A).sort().slice(-3).forEach(function(d){ KMTruck.live(A[d]).forEach(function(x){ var s = 'd:' + d + '/' + x.id; if (x.st === 'pick' && x.branch === to && !used[s]) { var l = { n:x.item, qty:+x.qty || '', unit:x.unit || 'EA', src:s }; ['img','u','t'].forEach(function(k){ if (x[k]) l[k] = x[k]; }); o.push(l); } }); });
    Object.keys(ROUTE_ROUNDS || {}).forEach(function(id){ var r = ROUTE_ROUNDS[id]; if (id.charAt(0) === '_' || !r || !r.hub) return; Object.keys(r.wants || {}).forEach(function(b){ var w = r.wants[b] || {}, s = 'r:' + id + '/' + b, at = typeof r.arrivedAt === 'number' ? r.arrivedAt : Date.parse(r.arrivedAt || ''); if (brNorm(b) !== to || !(+w.qty > 0) || used[s] || !(Date.now() - at < 36 * 3600000) || !(r.status === 'shipping' || (r.received || {})[b])) return;
      o.push({ n:r.name || (ROUTE_ITEMS[r.itemKey] || {}).name || '?', qty:+w.qty, unit:'EA', src:s }); }); });
    return o;
  }
  // ── 📋 엑셀처럼 이어 적는 하루 한 장 (2026-12-22 사장님 "한 지점당 그 당일의 인보이스에 계속 엑셀 칸 추가하듯")
  //    · 한 장 = 날짜 + 보낸 지점 + 받은 지점. 다시 열면 늘 같은 장이 이어진다
  //    · 저장 버튼 없음: 적을 때마다 저장. 못 보낸 것은 폰에 남겨 두었다가 다음에 보낸다
  var DIRTY = false, WAITW = 0, TM = 0, KP = 'truck.sheet.';
  function fkey(f){ return KP + [f.date, f.from, f.to].join('|'); }
  function keep(){ if (F && DIRTY) try { localStorage.setItem(fkey(F), JSON.stringify(F)); } catch(e){} }
  function sheetOf(date, from, to){ return all().filter(function(v){ return !v.void && v.date === date && v.from === from && v.to === to; }).pop(); }
  function canEdit(v){ return mine(v) || (isDrv() && v.date === today()); }
  function clone(v){ var f = JSON.parse(JSON.stringify(v)); f.lines = (f.lines || []).map(function(l){ if (has(l)) l.ap = 0; if (l.pos) l.was = 1; if (!l.qty) l.qty = ''; if (l.n === PH) l.n = ''; return l; }); return f; }
  function picked(){ var h = {}; F.lines.forEach(function(l){ if (l.src) h[l.src] = 1; }); return auto(F.to).filter(function(l){ return !h[l.src]; }); }
  var PH = 'Photo item';   // 이름 없이 사진만 올린 줄
  function body(f){ return (f.lines || []).filter(function(l){ return String(l.n || '').trim() || l.t; }).map(function(l){ var r = { n:String(l.n || '').trim().slice(0, 140) || PH, qty:+l.qty > 0 ? +l.qty : 0, unit:l.unit || 'EA' }; ['img','u','t','src','pid','bc'].forEach(function(k){ if (l[k]) r[k] = l[k]; }); if (has(l)) { r.p = +l.p; if (l.ap === 2 || (l.was && !l.ty)) r.pos = 1; } return r; }); }
  function stat(s){ var e = $('invStat'); if (e) e.textContent = s === 'ok' ? '✓ ' + L3('저장됨','Saved','Guardado') : s === 'go' ? L3('저장 중…','Saving…','Guardando…') : s === 'err' ? '⚠️ ' + L3('아직 저장 안 됨, 다시 시도 중','Not saved yet, retrying','Sin guardar, reintentando') : ''; }
  function send(f){
    var ls = body(f), now = Date.now(), old = f.id ? DATA[f.id] : null; if (!f.id && !ls.length) return Promise.resolve(false);
    var v = { from:f.from, to:f.to, driver:String(f.driver || '').trim() || meName(), recv:String(f.recv || '').trim(), note:String(f.note || '').trim(), lines:ls, up:now };
    if (old && !f.h0) v['hist/h' + now] = { by:meName(), at:now, was:JSON.stringify({ driver:old.driver, recv:old.recv || '', note:old.note || '', lines:(old.lines || []).map(function(l){ return [l.n, l.qty, l.unit, has(l) ? l.p : '']; }) }) };
    if (!f.id) { f.id = 'i' + now + Math.floor(Math.random() * 900 + 100); f.no = newNo(f.date, f.to, all().map(function(x){ return x.no; })); f.by = meName(); f.at = now; }
    if (!old) { v.no = f.no; v.date = f.date; v.by = f.by; v.at = f.at; }
    f.h0 = 1; f.up = now; return FB.update(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + f.date.slice(0, 7) + '/' + f.id), v).then(function(){ return true; });
  }
  function touch(){ DIRTY = true; keep(); stat('go'); clearTimeout(TM); TM = setTimeout(flush, 900); }
  function flush(){ clearTimeout(TM); if (!DIRTY || !F || F.wait || !OK || !FB) return; var f = F, k = fkey(f); DIRTY = false; WAITW++;
    send(f).then(function(ok){ WAITW--; if (DIRTY && F === f) return; if (!WAITW) try { localStorage.removeItem(k); } catch(e){} if (F === f) stat(ok ? 'ok' : ''); }, function(e){ console.warn('[inv save]', e && e.message); WAITW--; if (F === f) { DIRTY = true; stat('err'); TM = setTimeout(flush, 4000); } }); }
  // 지난번에 못 보낸 장이 있으면 보낸다
  function resume(){ if (resume.on || !isDrv()) return; resume.on = 1; try { Object.keys(localStorage).filter(function(k){ return k.indexOf(KP) === 0; }).forEach(function(k){ var f = JSON.parse(localStorage.getItem(k)); if (!f || (F && fkey(F) === k) || f.date.slice(0, 7) !== MON) return; if (!f.id) { var v = sheetOf(f.date, f.from, f.to); if (v) { f.id = v.id; f.no = v.no; f.lines = clone(v).lines.concat(f.lines); } } send(f).then(function(){ localStorage.removeItem(k); }, function(){}); }); } catch(e){ console.warn('[inv resume]', e); } }

  function load(date, from, to, id){
    flush(); var keepD = F ? F.driver : '';
    if (date.slice(0, 7) !== MON || !OK) { F = { wait:1, date:date, from:from, to:to, want:id || '', driver:keepD, lines:[] }; sub(date.slice(0, 7)); form(); return; }
    var v = id && DATA[id] ? Object.assign({ id:id }, DATA[id]) : sheetOf(date, from, to), d = null; DIRTY = false;
    if (v && !canEdit(v)) { F = null; doc(v.id); return; }
    try { d = JSON.parse(localStorage.getItem([KP + date, from, to].join('|'))); } catch(e){}
    if (d && d.lines && (!v || !d.id || d.id === v.id)) { F = d; if (v && !d.id) { F.id = v.id; F.no = v.no; F.lines = clone(v).lines.concat(d.lines); } DIRTY = true; }
    else F = v ? clone(v) : { date:date, from:from, to:to, driver:keepD || (TRIP.driver || {}).name || meName(), recv:'', note:'', lines:[] };
    fill(); form(); pos(); if (DIRTY) touch(); else if (F.id) stat('ok');
  }
  function fromFor(date, to){ var v = all().filter(function(x){ return !x.void && x.date === date && x.to === to; })[0]; return v ? v.from : to === 'LAS OLAS' ? 'HOLLYWOOD' : 'LAS OLAS'; }
  function open(v){
    if (!(history.state || {}).iv) try { history.pushState({ iv:1 }, ''); } catch(e){}
    KMTruck.ui.load(function(){}); prev(); if (window.KMPos && innerWidth >= 900) KMPos.reindex().catch(function(e){ console.warn('[pos idx]', e && e.message); });
    if (v) { load(v.date, v.from, v.to, v.id); return; }
    var a = KMDelivery.plan(TRIP, Date.now()).stops.filter(function(s){ return s.arrived; }).pop(), to = open.to || (a ? a.id === 'BACK' ? 'LAS OLAS' : a.id.replace(/_/g, ' ') : 'HOLLYWOOD'); open.to = '';
    load(today(), fromFor(today(), to), to);
  }
  function chips(k, sel){ return '<div class="xc">' + SH.filter(function(b){ return k === 'to' || b !== F.to; }).map(function(b){ var n = 0; if (k === 'to') all().forEach(function(v){ if (!v.void && v.date === F.date && v.to === b) n += (v.lines || []).length; }); return '<button data-inv="' + k + '" data-b="' + b + '" class="' + (b === sel ? 'on' : '') + '">' + b + (n ? ' <i>' + n + '</i>' : '') + '</button>'; }).join('') + '</div>'; }
  function form(){
    var f = function(l, x){ return '<label>' + l + x + '</label>'; };
    $('invOv').innerHTML = '<div class="inv-p"><div class="xh"><button data-inv="close">←</button><b>🧾 ' + esc(F.to) + '<small>' + esc(F.date.slice(5).replace('-', '/')) + ' <span id="invStat"></span></small></b></div>' +
      '<div class="xl">' + L3('받은 지점','Delivered to','Entregado a') + '</div>' + chips('to', F.to) + '<div class="xl">' + L3('보낸 지점','Sent from','Enviado de') + '</div>' + chips('from', F.from) +
      (F.wait ? '<div class="tn">' + (ERR ? '⚠️ ' + L3('불러오지 못했습니다. 화면을 새로 열어 주세요.','Could not load. Please reopen this page.','No se pudo cargar. Abra de nuevo.') : '⏳') + '</div></div>' :
      '<div id="invPick"></div><div class="xt"><div class="xr xhd"><span></span><b>' + L3('물건','Item','Artículo') + '</b><b>' + L3('수량','Qty','Cant.') + '</b><b>' + L3('단위','Unit','Unid.') + '</b><b>' + L3('단가 $','Price $','Precio $') + '</b></div><div id="invLines"></div>' +
      '<div class="xr xnew"><button data-inv="gal">🖼️</button><input id="invFind" autocomplete="off" enterkeyhint="next" maxlength="140" placeholder="➕ ' + L3('물건 이름을 적으세요','Type the next item','Escriba el artículo') + '"></div><div class="xs" id="invSug"></div></div>' +
      '<details class="xm"><summary>' + L3('날짜 · 배송 담당 · 받은 사람 · 메모','Date · driver · received by · note','Fecha · conductor · recibido · nota') + '</summary>' + f(L3('배송 날짜','Date','Fecha'), '<input type="date" data-f="date" max="' + today() + '" value="' + esc(F.date) + '">') + f(L3('배송 담당','Driver','Conductor'), '<input data-f="driver" maxlength="40" value="' + esc(F.driver) + '">') + f(L3('받은 직원 이름','Received by','Recibido por'), '<input data-f="recv" maxlength="60" value="' + esc(F.recv || '') + '">') + f(L3('메모','Note','Nota'), '<input data-f="note" maxlength="300" value="' + esc(F.note || '') + '">') + '</details>' +
      '<input type="file" id="invFile" accept="image/*" capture="environment" class="hidden"><input type="file" id="invGal" accept="image/*" multiple class="hidden"></div><div class="xb"><span id="invTot"></span><button class="cam" data-inv="scan">' + BAR + ' ' + L3('스캔','Scan','Código') + '</button><button class="cam" data-inv="cam">📷 ' + L3('사진','Photo','Foto') + '</button><button data-inv="close">' + L3('완료','Done','Listo') + '</button></div>');
    $('invOv').style.display = 'block'; document.body.style.overflow = 'hidden'; if (!F.wait) lines();
  }
  function lines(){
    if (!F || !$('invLines')) return;
    $('invLines').innerHTML = F.lines.map(function(l, i){ return '<div class="xr"><span data-inv="big" data-i="' + i + '">' + KMTruck.ui.pic(l, 'xp') + '</span><textarea rows="1" placeholder="' + L3('이름 적기','Type name','Nombre') + '" data-ln="' + i + '" enterkeyhint="next" maxlength="140">' + esc(l.n) + '</textarea><input inputmode="decimal" enterkeyhint="next" data-lq="' + i + '" value="' + esc(l.qty) + '" placeholder="?"' + (+l.qty > 0 ? '' : ' class="bad"') + '><button data-inv="un" data-un="' + i + '" data-i="' + i + '">' + esc(l.unit) + '</button><input inputmode="decimal" enterkeyhint="next" data-lp="' + i + '" value="' + esc(l.p == null ? '' : l.p) + '" placeholder="0.00"><div class="x2"><small class="inv-ph" data-lh="' + i + '">' + hint(l) + '</small><b data-la="' + i + '">' + (has(l) ? usd(amt(l)) : '-') + '</b><button data-inv="rm" data-i="' + i + '">✕</button></div><div class="xs" data-sg="' + i + '"></div></div>'; }).join('');
    var p = picked(); $('invPick').innerHTML = !p.length ? '' : '<div class="xk"><b>📦 ' + L3('픽업한 물건, 누르면 추가','Picked up, tap to add','Recogido, toque para agregar') + '</b>' + p.map(function(l, i){ return '<button data-inv="pk" data-i="' + i + '">+ ' + esc(l.n) + (l.qty ? ' ' + esc(l.qty) + ' ' + esc(l.unit) : '') + '</button>'; }).join('') + (p.length > 1 ? '<button class="all" data-inv="pka">' + L3('전부 추가','Add all','Agregar todo') + '</button>' : '') + '</div>';
    tot();
  }
  function tot(){ var x = $('invTot'); if (x) x.innerHTML = '<b>' + usd(total(F.lines)) + '</b><small>' + F.lines.length + L3('품목',' items',' art.') + (noP(F.lines) ? ' · ' + L3('단가 없음 ','no price ','sin precio ') + noP(F.lines) : '') + '</small>'; }
  function sug(q, box, i){
    if (!box) return; q = q.trim().toLowerCase(); var o = []; if (q.length > 1) { var w = q.split(/\s+/), hit = function(s){ s = s.toLowerCase(); return w.every(function(k){ return s.indexOf(k) >= 0; }); };
      (KMTruck.ui.cats() || []).forEach(function(c){ c.items.forEach(function(x){ if (hit(x[0] + ' ' + x[1])) o.push([x[0], x[2]]); }); }); var A = KMTruck.ui.full() || []; for (var j = 0; j < A.length && o.length < 8; j++) if (hit(A[j][0])) o.push(A[j]); }
    box.innerHTML = o.slice(0, 8).map(function(x){ return '<button data-inv="sug" data-i="' + i + '" data-n="' + esc(x[0]) + '" data-m="' + esc(x[1] || '') + '">' + KMTruck.ui.pic({ img:x[1] }, 'xp') + '<span>' + esc(x[0]) + '</span></button>'; }).join('');
  }
  function foc(s){ var e = document.querySelector(s); if (e) { e.focus(); if (e.select) e.select(); } }
  // "김치 6", "tofu 3 box" 처럼 적으면 수량까지 나눠 넣는다 (250g 같은 규격은 이름)
  function cut(s){ var m = /^(.*\D)\s+[x×]?\s*(\d+(?:\.\d+)?)\s*(ea|pcs?|개|box(?:es)?|bx|박스|lbs?|bags?|봉)?$/i.exec(s.trim()), u = m && (m[3] || '').toLowerCase(); return m ? { n:m[1].trim(), qty:+m[2], unit:/^(b(ox|x)|박)/.test(u) ? 'BOX' : /^lb/.test(u) ? 'LB' : /^(bag|봉)/.test(u) ? 'BAG' : 'EA', nu:u ? 0 : 1 } : { n:s.trim(), qty:'', unit:'EA', nu:1 }; }
  function push(l, go){ F.lines.push(l); fill(); if ($('invFind')) $('invFind').value = ''; $('invSug').innerHTML = ''; lines(); pos(); touch(); if (go) foc('[data-lq="' + (F.lines.length - 1) + '"]'); }
  function addNew(go){ var s = $('invFind').value.trim(); if (/^\d{8,14}$/.test(s)) { $('invFind').value = ''; $('invSug').innerHTML = ''; got(s); return; } if (s) { var l = cut(s); push(l, go && !l.qty); if (go && l.qty) foc('#invFind'); } }
  // 📷 찍는 즉시 한 줄: 작은 사진은 인보이스에, 큰 사진은 dispatchPhotos 에 한 번만. 키보드를 띄우지 않아 바로 또 찍을 수 있다
  function photos(ps){ var f = F, i = 0; (function next(){ var p = ps[i]; if (!p) return; i++;
    compress(p, 260, .55).then(function(d){ if (F !== f) return; var s = i === 1 && $('invFind') ? $('invFind').value.trim() : '', l = s ? cut(s) : { n:'', qty:'', unit:'EA', nu:1 }; l.t = d; l.pid = 'iv' + Date.now() + Math.floor(Math.random() * 900 + 100); push(l); var e = document.querySelector('[data-ln="' + (f.lines.length - 1) + '"]'); if (e) e.scrollIntoView({ block:'center' });
      return compress(p, 1100, .7).then(function(g){ return FB.set(FB.ref(FB.db, 'dispatchPhotos/' + l.pid), { p0:g }); }).catch(function(er){ console.warn('[inv photo]', er && er.message); l.pid = ''; touch(); }); }, function(){ alert(L3('사진을 읽지 못했습니다.','Could not read the photo.','No se pudo leer la foto.')); }).then(next); })(); }
  // 📷 바코드: 이름·단위·단가가 POS 에서 바로. 이미 있는 물건은 그 줄을 보여 주고, 저울 라벨은 무게를 더한다
  var SL = null, ST = null, SN = 0;
  function put(l, x){ l.n = x.n; l.bc = x.c; l.px = x; l.pk = F.from + '|' + x.n; l.nu = 0; l.sv = 0; var a = (KMTruck.ui.full() || []).filter(function(y){ return y[0].toUpperCase() === x.n.toUpperCase(); })[0]; if (a && a[1] && !l.u && !l.t) l.img = a[1]; setPos(l); if (l.ap === 2) l.sv = 1; }
  function got(code){ var f = F, tg = ST, n = ++SN; if (!window.KMPos) return; SL = null; KMScan.card('<div class="sc-c">⏳ ' + esc(code) + '</div>');
    KMPos.scan(code, F.from).then(function(x){ if (F !== f || n !== SN && !x) return;
      if (tg && x) { if (tg.unit === 'EA' && x.u) tg.unit = x.u; if (tg.ap || !has(tg)) { tg.p = ''; tg.ap = 0; } put(tg, x); lines(); touch(); KMScan.close(); return; }
      if (!x) { if (!KMScan.on()) { push({ n:'Barcode ' + code, qty:1, unit:'EA', nu:1 }); return; } KMScan.card('<div class="sc-c"><b>⚠️ ' + L3('POS 에 없는 바코드','Not in POS','No está en POS') + '</b><small>' + esc(code) + '</small>' + (tg ? '' : '<div class="sc-q"><input id="scN" maxlength="140" placeholder="' + L3('물건 이름을 적으세요','Type the item name','Escriba el nombre') + '"><button data-inv="sa">' + L3('추가','Add','Agregar') + '</button></div>') + '</div>'); return; }
      var l = f.lines.filter(function(y){ return y.bc ? y.bc === x.c && (y.unit === 'BOX') === !!x.box : y.n.toUpperCase() === x.n.toUpperCase() && (y.unit === 'BOX') === !!x.box; })[0], old = !!l;
      if (l) { if (x.qty && l.unit === x.u) { l.qty = Math.round(((+l.qty || 0) + x.qty) * 1000) / 1000; old = false; } } else { l = { n:x.n, qty:x.qty || 1, unit:x.box ? 'BOX' : x.u }; put(l, x); f.lines.push(l); if (!has(l)) fill(); }
      lines(); touch(); if (n === SN) { SL = l; card(old); } if (!KMScan.on()) { var e = document.querySelector('[data-lq="' + f.lines.indexOf(l) + '"]'); if (e) { e.focus(); e.select(); } } },
      function(e){ console.warn('[inv scan]', e && e.message); if (F !== f) return; KMScan.again(); if (KMScan.on()) KMScan.card('<div class="sc-c"><b>⚠️ ' + L3('인터넷이 불안정합니다. 다시 찍어 주세요','Bad connection. Scan again','Mala conexión. Escanee otra vez') + '</b></div>'); else push({ n:'Barcode ' + code, qty:1, unit:'EA', nu:1 }); }); }
  function card(old){ var l = SL; if (!l) return; var x = l.px || {}; KMScan.card('<div class="sc-c"><div class="sc-n">' + KMTruck.ui.pic(l, 'xp') + '<b>' + esc(l.n) + '<small>' + (has(l) ? usd(+l.p) + '/' + esc(l.unit) + ' · <u id="scA">' + usd(amt(l)) + '</u>' : x.many ? x.many.map(function(p){ return '<button data-inv="sv" data-v="' + p + '">' + usd(p) + '</button>'; }).join(' ') : L3('단가 없음','No price','Sin precio')) + (old ? ' · ' + L3('이미 있는 물건','Already on the list','Ya está en la lista') : '') + '</small></b></div><div class="sc-q"><button data-inv="sm">−</button><input id="scQ" inputmode="decimal" value="' + esc(l.qty) + '"><button data-inv="sp">+</button><button class="u" data-inv="su">' + esc(l.unit) + '</button><button class="x" data-inv="sx">🗑</button></div></div>'); }
  function scanOpen(tg){ ST = tg || null; KMScan.open({ onCode:got, title:tg ? tg.n || L3('바코드 스캔','Scan','Escanear') : L3('바코드 스캔','Scan barcodes','Escanear códigos'), onClose:function(){ ST = SL = null; if (F) lines(); } }); }
  function setName(i, n, img){ var o = F.lines[i]; if (!o || o.n === n) return; o.n = n; o.bc = ''; if (img && !o.u && !o.t) o.img = img; if (o.ap || o.was || !has(o)) { o.p = ''; o.ap = 0; o.was = 0; o.nu = o.unit === 'EA' ? 1 : 0; } fill(); touch(); }
  function close(){ if ((history.state || {}).iv) { history.back(); return; } shut(); }
  function shut(){ if (F && $('invFind') && $('invFind').value.trim()) addNew(); flush(); F = null; $('invOv').style.display = 'none'; $('invOv').innerHTML = ''; document.body.style.overflow = ''; draw(); }
  function paper(v){ return '<h2>KIMCHI MART · STORE DELIVERY INVOICE' + (v.void ? ' (VOID)' : '') + '</h2><p><b>' + esc(v.no) + '</b> · ' + esc(v.date) + '<br>From: <b>' + esc(v.from) + '</b> → To: <b>' + esc(v.to) + '</b><br>Driver: <b>' + esc(v.driver) + '</b>' + (v.recv ? ' · Received by: <b>' + esc(v.recv) + '</b>' : '') + (v.note ? '<br>Note: ' + esc(v.note) : '') + '</p><table><tr><th>#</th><th></th><th>Item</th><th class="q">Qty</th><th class="q">Amount</th></tr>' + (v.lines || []).map(function(l, i){ return '<tr><td>' + (i + 1) + '</td><td class="im">' + KMTruck.ui.pic(l, 'ip') + '</td><td>' + esc(l.n) + '</td><td class="q">' + num(l.qty) + ' ' + esc(l.unit) + '</td><td class="q">' + (has(l) ? usd(amt(l)) + '<br><small>@ ' + usd(+l.p) + '</small>' : '-') + '</td></tr>'; }).join('') + '<tr><td></td><td></td><td><b>TOTAL</b></td><td></td><td class="q">' + usd(total(v.lines)) + '</td></tr></table>' + (noP(v.lines) ? '<p>* ' + noP(v.lines) + ' item(s) without a price, not in the total</p>' : ''); }
  function doc(id){ var v = Object.assign({ id:id }, DATA[id]); if (!v.no) return; var hs = Object.keys(v.hist || {}).length;
    $('invOv').innerHTML = '<div class="inv-p"><div class="inv-h"><b>🧾 ' + esc(v.no) + '</b><button data-inv="close">✕</button></div><div class="inv-doc">' + paper(v) + '</div><div class="tn">' + L3('작성','Saved by','Guardado por') + ': ' + esc(v.by) + ' ' + fmtTime(v.at) + (hs ? ' · ' + L3('고침 ' + hs + '번','edited ' + hs + 'x','editado ' + hs + 'x') : '') + (v.void ? '<br>' + L3('취소','Void','Anulada') + ': ' + esc(v.void.by) + ' ' + fmtTime(v.void.at) + ' · ' + esc(v.void.why) : '') + '</div><div class="inv-f"><button data-inv="p1" data-id="' + esc(id) + '">🖨 ' + L3('인쇄','Print','Imprimir') + '</button>' + (canEdit(v) && !v.void ? '<button data-inv="edit" data-id="' + esc(id) + '">✏️ ' + L3('고치기','Edit','Editar') + '</button><button data-inv="void" data-id="' + esc(id) + '">🚫 ' + L3('취소 처리','Void','Anular') + '</button>' : '') + '</div></div>';
    $('invOv').style.display = 'block'; document.body.style.overflow = 'hidden'; }
  function print(vs){ var w = window.open('', '_blank'); if (!w) { alert(t('popupBlock')); return; } var base = location.href.replace(/[^/]*$/, '');
    w.document.write('<meta charset="utf-8"><title>Store Delivery Invoice</title><style>body{font-family:Arial,"Malgun Gothic",sans-serif;font-size:14px}h2{font-size:18px;margin:0 0 6px}section{page-break-after:always}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:4px 7px;text-align:left}.q{text-align:right;font-weight:700;white-space:nowrap}.im{width:44px}.ip{width:40px;height:40px;object-fit:contain}.sg{margin-top:34px;display:flex;gap:40px}.sg div{flex:1;border-top:1px solid #000;padding-top:4px}</style>' + vs.map(function(v){ return '<section>' + paper(v).replace(/loading="lazy" /g, '').replace(/src="\.\//g, 'src="' + base) + '<div class="sg"><div>Delivered by</div><div>Received by</div></div></section>'; }).join('')); w.document.close(); setTimeout(function(){ try { w.print(); } catch(e){} }, 800); }

  document.addEventListener('mousedown', function(e){ if (F && e.target.closest && e.target.closest('[data-inv="sug"],[data-inv="cam"],[data-inv="gal"]')) e.preventDefault(); });   // 이름 칸에서 손을 떼도 고른 것이 먼저
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-inv]'); if (!b) return; var a = b.getAttribute('data-inv'), i = +b.getAttribute('data-i'), id = b.getAttribute('data-id'), l = F && F.lines && F.lines[i], z = b.getAttribute('data-b');
    if (a === 'new') { open.to = b.getAttribute('data-to') || ''; open(); } else if (a === 'close') close(); else if (a === 'list' || a === 'sum') { TAB = a; draw(); } else if (a === 'open') { if (!(history.state || {}).iv) try { history.pushState({ iv:1 }, ''); } catch(e){} doc(id); }
    else if (a === 'edit') open(Object.assign({ id:id }, DATA[id])); else if (a === 'p1') print([DATA[id]]); else if (a === 'print') print(show().filter(function(v){ return !v.void; }));
    else if (a === 'void') { var why = (prompt(L3('취소하는 이유를 적어 주세요','Reason for voiding','Motivo de anulación')) || '').trim(); if (why) FB.update(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + MON + '/' + id), { void:{ by:meName(), at:Date.now(), why:why.slice(0, 200) } }).then(function(){ doc(id); }).catch(function(e){ alert('❌ ' + (e.message || e)); }); }
    else if (a === 'csv') { var u = URL.createObjectURL(new Blob([csv(show())], { type:'text/csv' })), k = document.createElement('a'); k.href = u; k.download = 'store-delivery-' + MON + (FIL ? '-' + FIL.replace(/ /g, '-') : '') + '.csv'; document.body.appendChild(k); k.click(); k.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 5000); }
    else if (!F) return;
    else if (a === 'to') { if (z !== F.to) { if (F.lines && $('invFind') && $('invFind').value.trim()) addNew(); load(F.date, fromFor(F.date, z), z); } }
    else if (a === 'from') { if (z !== F.from) { if ($('invFind') && $('invFind').value.trim()) addNew(); load(F.date, z, F.to); } }
    else if (a === 'scan') { if ($('invFind').value.trim()) addNew(); scanOpen(); } else if (a === 'rs') scanOpen(l);
    else if (a === 'sa') { var sn = $('scN').value.trim(); if (sn) { push({ n:sn, qty:1, unit:'EA', nu:1 }); SL = F.lines[F.lines.length - 1]; card(); } else $('scN').focus(); }
    else if (/^s[mpuxv]$/.test(a)) { var sl = SL, si = F.lines.indexOf(sl); if (si < 0) return; if (a === 'sm' || a === 'sp') sl.qty = Math.max(1, Math.round(((+sl.qty || 0) + (a === 'sp' ? 1 : -1)) * 1000) / 1000); if (a === 'su') { sl.unit = UN[(UN.indexOf(sl.unit) + 1) % UN.length]; if (sl.ap) { sl.p = known(sl); sl.ap = sl.p !== '' ? 1 : 0; } setPos(sl); } if (a === 'sv') { sl.p = +b.getAttribute('data-v'); sl.ap = 2; sl.sv = 1; } if (a === 'sx') { F.lines.splice(si, 1); SL = null; KMScan.again(); KMScan.card(''); } else card(); lines(); touch(); }
    else if (a === 'cam') $('invFile').click(); else if (a === 'gal') $('invGal').click();
    else if (a === 'big') { if (l && l.pid) FB.get(FB.ref(FB.db, 'dispatchPhotos/' + l.pid)).then(function(s){ s = s.val(); openLightbox([(s && s.p0) || l.t]); }, function(){ openLightbox([l.t]); }); else { var im = b.querySelector('img'); if (im) openLightbox([im.src]); } }
    else if (a === 'pk' || a === 'pka') { var P = picked(); (a === 'pka' ? P : [P[i]]).forEach(function(x){ if (x) F.lines.push(x); }); fill(); lines(); pos(); touch(); }
    else if (a === 'sug') { var n = b.getAttribute('data-n'), m = b.getAttribute('data-m'); if (i < 0) { var c = cut($('invFind').value), g = { n:n, qty:'', unit:'EA', nu:1 }; if (m) g.img = m; push(g, true); } else { setName(i, n, m); lines(); pos(); foc('[data-lq="' + i + '"]'); } }
    else if (l) { if (a === 'un') { l.unit = UN[(UN.indexOf(l.unit) + 1) % UN.length]; var kp = known(l); if (l.ap || kp !== '') { l.p = kp; l.ap = kp !== '' ? 1 : 0; } l.nu = 0; setPos(l); } if (a === 'mp') { l.p = +b.getAttribute('data-v'); l.ap = 2; } if (a === 'rm') F.lines.splice(i, 1); lines(); touch(); }
  });
  // Enter: 이름 → 수량 → 다음 줄
  document.addEventListener('keydown', function(e){ if (!F || e.key !== 'Enter' || e.isComposing) return; var x = e.target, n = x.getAttribute('data-ln'), q = x.getAttribute('data-lq'), p = x.getAttribute('data-lp'); if (x.id === 'invFind') { e.preventDefault(); addNew(true); } else if (n != null) { e.preventDefault(); foc('[data-lq="' + n + '"]'); } else if (q != null || p != null) { e.preventDefault(); foc('#invFind'); } });
  document.addEventListener('change', function(e){ var x = e.target, f = x.getAttribute('data-f'), cn = x.getAttribute('data-ln');
    if (x.id === 'invMon') sub(x.value); else if (x.id === 'invFil') { FIL = x.value; draw(); } else if (!F) return;
    else if (cn != null) { setTimeout(function(){ var s = document.querySelector('[data-sg="' + cn + '"]'); if (s) s.innerHTML = ''; }, 0); pos(); }
    else if (x.id === 'invFind') addNew();
    else if (x.id === 'invFile' || x.id === 'invGal') { var ps = Array.prototype.slice.call(x.files || []); x.value = ''; photos(ps); }
    else if (f === 'date' && /^\d{4}-\d\d-\d\d$/.test(x.value) && x.value <= today()) load(x.value, F.from, F.to); });
  document.addEventListener('input', function(e){ if (!F) return; var x = e.target, f = x.getAttribute('data-f'), n = x.getAttribute('data-ln'), q = x.getAttribute('data-lq'), pr = x.getAttribute('data-lp'), l = F.lines[n != null ? n : q != null ? q : pr];
    if (x.id === 'scQ') { if (SL) { SL.qty = String(x.value).replace(',', '.').trim(); if ($('scA')) $('scA').textContent = usd(amt(SL)); lines(); touch(); } return; }
    if (x.id === 'invFind') { sug(cut(x.value).n, $('invSug'), -1); return; } if (f && f !== 'date') { F[f] = x.value; touch(); return; } if (!l) return;
    if (n != null) { setName(+n, x.value.replace(/\n/g, ' ')); sug(x.value, document.querySelector('[data-sg="' + n + '"]'), +n); return; }
    if (pr != null) { l.p = price(x.value); l.ap = l.p === '' ? 1 : 0; l.ty = 1; x.classList.toggle('bad', l.p !== '' && !has(l)); document.querySelector('[data-lh="' + pr + '"]').innerHTML = hint(l); }
    else { l.qty = String(x.value).replace(',', '.').trim(); x.classList.toggle('bad', !(+l.qty > 0)); }
    document.querySelector('[data-la="' + (pr != null ? pr : q) + '"]').textContent = has(l) ? usd(amt(l)) : '-'; tot(); touch(); });
  window.addEventListener('popstate', function(){ if ($('invOv').style.display === 'block' && !(history.state || {}).iv) shut(); });
  document.addEventListener('visibilitychange', function(){ if (document.hidden) flush(); });
  window.invRender = function(){ if (!OFF && FB) sub(MON || today().slice(0, 7)); else draw(); };
  MON = today().slice(0, 7); var m0 = MON; MON = ''; if (FB) sub(m0); else { MON = m0; draw(); }
})();
