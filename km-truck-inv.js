/* 🧾 지점간 배송 완료 인보이스 (2026-12-22 사장님: "배송 담당이 각 지점에 어떤 제품이 배송 완료됐는지 남기고, 언제든 열어 보고 지점간 회계 정산")
   · 저장 dispatch/lasolas/invoices/{YYYY-MM}/{id} = { no, date, from, to, driver, recv, note, lines:[{n,img|u|t,qty,unit,src}], by, at, hist, void }
   · 한 장 = 보낸 지점 → 받은 지점. 지우지 않고 '취소' 표시만, 고치면 고친 기록이 남는다
   · lines[].p = 단가(달러). 금액은 누구나 본다 (2026-12-22 사장님 "다 봐야해 누구든" — 이 배송 인보이스만. 매출·급여 등은 그대로 세 분만)
   · 단가는 지난 배송 인보이스에 적은 값만 불러온다. POS 원가는 끌어오지 않는다 */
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
  function csv(list){ var q = function(s){ s = String(s == null ? '' : s); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, o = [['Invoice','Date','From','To','Item','Qty','Unit','Unit price','Amount','Driver','Received by','Note']];
    list.forEach(function(v){ if (!v.void) (v.lines || []).forEach(function(l){ o.push([v.no, v.date, v.from, v.to, l.n, +l.qty, l.unit, has(l) ? +l.p : '', has(l) ? amt(l) : '', v.driver, v.recv || '', v.note || '']); }); }); return '\ufeff' + o.map(function(r){ return r.map(function(c){ return typeof c === 'number' ? c : q(c); }).join(','); }).join('\r\n'); }
  function newNo(date, to, used){ var b = 'SD-' + date.slice(2).replace(/-/g, '') + '-' + (CODE[to] || 'XX') + '-', i = 1; while (used.indexOf(b + i) >= 0) i++; return b + i; }
  window.KMInv = { net:net, last:last, total:total, price:price, usd:usd, sum:sum, check:check, csv:csv, newNo:newNo };
  if (typeof document === 'undefined' || !document.getElementById('secInv')) return;

  var MON = '', DATA = {}, PREV = [], OFF = null, OK = false, ERR = false, F = null, FIL = '', TAB = 'list', BUSY = false, K = 'truck.inv.draft';
  var $ = function(i){ return document.getElementById(i); }, SH = KMTruck.SHOPS;
  function today(){ return KMDelivery.dayKey(Date.now()); }
  function role(){ try { return String((JSON.parse(localStorage.getItem('chat.me')) || {}).role || '').toUpperCase(); } catch(e){ return ''; } }
  function mine(v){ return /^(OWNER|EXECUTIVE)$/.test(role()) || (isDrv() && v.by === meName()); }
  function all(){ return Object.keys(DATA).map(function(k){ return Object.assign({ id:k }, DATA[k]); }).filter(function(v){ return v.no; }).sort(function(a, b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at; }); }
  // 지난달 단가도 이어 쓰도록 한 번만 읽는다
  function prev(){ if (prev.on || !FB) return; prev.on = 1; var p = today().split('-'), y = +p[0], m = +p[1] - 1; if (!m) { m = 12; y--; } FB.get(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + y + '-' + ('0' + m).slice(-2))).then(function(s){ var d = s.val() || {}; PREV = Object.keys(d).map(function(k){ return d[k]; }); if (F) { fill(); lines(); } }).catch(function(){ prev.on = 0; }); }
  function known(l){ return last(PREV.concat(all()), l.n, l.unit); }
  function fill(){ F.lines.forEach(function(l){ if (!has(l) && !l.p) { var k = known(l); if (k !== '') { l.p = k; l.ap = 1; } } }); }
  function show(){ return all().filter(function(v){ return !FIL || v.from === FIL || v.to === FIL; }); }
  function sub(m){ if (!FB || (m === MON && OFF)) return; if (OFF) OFF(); MON = m; DATA = {}; OK = ERR = false; OFF = FB.onValue(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + m), function(s){ DATA = s.val() || {}; OK = true; draw(); if (F) { if (!F.id) more(); lines(); } }, function(e){ console.warn('[inv]', e && e.message); OFF = null; ERR = true; draw(); }); draw(); }
  function opt(a, v, first){ return (first != null ? '<option value="">' + first + '</option>' : '') + a.map(function(b){ return '<option' + (b === v ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join(''); }
  function months(){ var o = [], p = today().split('-'), y = +p[0], m = +p[1]; while (o.length < 24 && (y > 2026 || m >= 12)) { o.push(y + '-' + ('0' + m).slice(-2)); if (--m < 1) { m = 12; y--; } } return o; }
  function num(n){ return String(Math.round(n * 1000) / 1000); }

  function draw(){
    $('secInvT').textContent = '🧾 ' + L3('배송 완료 인보이스','Delivery invoices','Facturas de entrega') + (OK && all().length ? ' (' + all().filter(function(v){ return !v.void; }).length + ')' : '');
    var h = isDrv() ? '<button class="inv-new" data-inv="new">➕ ' + L3('인보이스 작성','New invoice','Nueva factura') + '</button>' : '';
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
  function keep(){ if (F) try { localStorage.setItem(K, JSON.stringify(F)); } catch(e){} }
  function pull(){ var h = {}; F.lines = F.lines.filter(function(l){ return !l.src || l.keep; }); F.lines.forEach(function(l){ if (l.src) h[l.src] = 1; }); F.lines = auto(F.to).filter(function(l){ return !h[l.src] && (F.drop || []).indexOf(l.src) < 0; }).concat(F.lines); }
  // 쓰던 것을 이어 쓸 때: 고친 수량은 그대로 두고, 그새 픽업한 것만 더하고, 이미 저장된 것은 뺀다
  function more(){ var a = auto(F.to), ok = {}, h = {}; a.forEach(function(l){ ok[l.src] = 1; }); F.lines = F.lines.filter(function(l){ return !l.src || ok[l.src]; }); F.lines.forEach(function(l){ if (l.src) h[l.src] = 1; }); a.forEach(function(l){ if (!h[l.src] && (F.drop || []).indexOf(l.src) < 0) F.lines.push(l); }); }
  function open(v){
    sub(v ? v.date.slice(0, 7) : today().slice(0, 7));
    if (v) F = JSON.parse(JSON.stringify(v)), F.lines.forEach(function(l){ l.keep = 1; });
    else { var d = null; try { d = JSON.parse(localStorage.getItem(K)); } catch(e){}
      if (d && !d.id && d.lines && (!open.to || d.to === open.to) && d.date === today()) { F = d; more(); }
      else { var a = KMDelivery.plan(TRIP, Date.now()).stops.filter(function(s){ return s.arrived; }).pop(), to = open.to || (a ? a.id === 'BACK' ? 'LAS OLAS' : a.id.replace(/_/g, ' ') : ''); F = { date:today(), from:to === 'LAS OLAS' ? 'HOLLYWOOD' : 'LAS OLAS', to:to, driver:(TRIP.driver || {}).name || meName(), recv:'', note:'', lines:[], drop:[] }; pull(); } }
    open.to = ''; prev(); fill(); form();
  }
  function form(){
    var f = function(l, x){ return '<label>' + l + x + '</label>'; };
    $('invOv').innerHTML = '<div class="inv-p"><div class="inv-h"><b>🧾 ' + (F.id ? esc(F.no) : L3('배송 완료 인보이스','Delivery invoice','Factura de entrega')) + '</b><button data-inv="close">✕</button></div>' +
      '<div class="inv-2">' + f(L3('보낸 지점','From','De'), '<select data-f="from">' + opt(SH, F.from, '-') + '</select>') + f(L3('받은 지점','To','Para'), '<select data-f="to">' + opt(SH, F.to, '-') + '</select>') + f(L3('배송 날짜','Date','Fecha'), '<input type="date" data-f="date" max="' + today() + '" value="' + esc(F.date) + '"' + (F.id ? ' disabled' : '') + '>') + f(L3('배송 담당','Driver','Conductor'), '<input data-f="driver" maxlength="40" value="' + esc(F.driver) + '">') + '</div>' +
      '<div class="inv-t">' + L3('배송한 물건','Items delivered','Artículos entregados') + '</div><div id="invLines"></div>' +
      '<div class="tkf"><button type="button" class="inv-c" data-inv="cam">📷</button><input id="invFind" autocomplete="off" placeholder="' + L3('물건 이름 추가','Add an item','Agregar artículo') + '"><button type="button" class="inv-a" data-inv="add">➕</button></div><div id="invSug"></div>' +
      f(L3('받은 직원 이름','Received by','Recibido por'), '<input data-f="recv" maxlength="60" value="' + esc(F.recv || '') + '">') + f(L3('메모 (선택)','Note (optional)','Nota (opcional)'), '<input data-f="note" maxlength="300" value="' + esc(F.note || '') + '">') +
      '<button class="inv-new" data-inv="save" id="invSave">✅ ' + L3('배송 완료로 저장','Save as delivered','Guardar como entregado') + '</button><input type="file" id="invFile" accept="image/*" class="hidden"></div>';
    $('invOv').style.display = 'block'; document.body.style.overflow = 'hidden'; lines();
  }
  function lines(){
    if (!F || !$('invLines')) return;
    $('invLines').innerHTML = F.lines.length ? F.lines.map(function(l, i){ return '<div class="tkr">' + KMTruck.ui.pic(l, 'tkp') + '<div class="tkn"><input class="tki" data-ln="' + i + '" value="' + esc(l.n) + '" placeholder="' + L3('물건 이름','Item name','Nombre') + '"></div><div class="tkc" style="width:100%"><button data-inv="mi" data-i="' + i + '">−</button><input inputmode="decimal" data-lq="' + i + '" value="' + esc(l.qty) + '" placeholder="?" style="width:70px' + (+l.qty > 0 ? '' : ';border-color:#dc2626') + '"><button data-inv="pl" data-i="' + i + '">+</button><button class="u" data-inv="un" data-i="' + i + '">' + esc(l.unit) + '</button><span style="flex:1"></span><button data-inv="rm" data-i="' + i + '">✕</button></div><div class="inv-pr"><span>' + L3('단가','Price','Precio') + ' $</span><input inputmode="decimal" data-lp="' + i + '" value="' + esc(l.p == null ? '' : l.p) + '" placeholder="0.00"><b data-la="' + i + '">' + (has(l) ? usd(amt(l)) : '-') + '</b></div></div>'; }).join('') + '<div class="inv-tt"><span>' + L3('합계','Total','Total') + '</span><b id="invTot"></b></div>' : '<div class="tn">' + L3('픽업을 누른 물건은 자동으로 들어옵니다. 없으면 아래에서 추가하세요.','Items marked Picked up come in by themselves. Add others below.','Los artículos recogidos aparecen solos. Agregue otros abajo.') + '</div>';
    tot(); keep();
  }
  function tot(){ var x = $('invTot'); if (x) x.textContent = usd(total(F.lines)) + (noP(F.lines) ? ' · ' + L3('단가 없음 ','no price ','sin precio ') + noP(F.lines) : ''); }
  function sug(){
    var q = $('invFind').value.trim().toLowerCase(), o = []; if (q.length > 1) { var w = q.split(/\s+/), hit = function(s){ s = s.toLowerCase(); return w.every(function(k){ return s.indexOf(k) >= 0; }); };
      (KMTruck.ui.cats() || []).forEach(function(c){ c.items.forEach(function(x){ if (hit(x[0] + ' ' + x[1])) o.push([x[0], x[2]]); }); }); var A = KMTruck.ui.full(); if (!A) KMTruck.ui.load(sug); else for (var i = 0; i < A.length && o.length < 12; i++) if (hit(A[i][0])) o.push(A[i]); }
    $('invSug').innerHTML = o.slice(0, 12).map(function(x){ return '<button data-inv="sug" data-n="' + esc(x[0]) + '" data-m="' + esc(x[1] || '') + '">' + KMTruck.ui.pic({ img:x[1] }, 'tkp') + '<span>' + esc(x[0]) + '</span></button>'; }).join('');
  }
  function add(n, img, t){ var l = { n:n, qty:1, unit:'EA' }; if (img) l.img = img; if (t) l.t = t; F.lines.push(l); fill(); $('invFind').value = ''; sug(); lines(); }
  function close(){ keep(); if (F && F.id) try { localStorage.removeItem(K); } catch(e){} F = null; $('invOv').style.display = 'none'; $('invOv').innerHTML = ''; document.body.style.overflow = ''; }
  var MSG = { store:['보낸 지점과 받은 지점을 골라 주세요.','Choose both stores.','Elija las dos tiendas.'], same:['보낸 지점과 받은 지점이 같습니다.','From and To are the same store.','Las tiendas son iguales.'], driver:['배송 담당 이름을 넣어 주세요.','Type the driver name.','Escriba el conductor.'], empty:['배송한 물건을 넣어 주세요.','Add the delivered items.','Agregue los artículos.'], name:['이름이 빈 물건이 있습니다.','An item has no name.','Falta el nombre de un artículo.'], price:['단가를 숫자로 적어 주세요.','A price is not a number.','El precio no es un número.'], qty:['수량이 빈 물건이 있습니다.','An item has no quantity.','Falta la cantidad de un artículo.'] };
  function save(){
    if (BUSY || !F) return; if (!FB || !OK) { alert(L3('아직 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요.','Still loading. Please try again in a moment.','Cargando. Intente de nuevo.')); return; }
    if ($('invFind').value.trim()) add($('invFind').value.trim()); F.driver = String(F.driver || '').trim(); if (!/^\d{4}-\d\d-\d\d$/.test(F.date) || F.date > today()) F.date = today();
    var c = check(F); if (c) { alert(L3.apply(null, MSG[c])); return; } if (F.date.slice(0, 7) !== MON) { sub(F.date.slice(0, 7)); alert(L3('날짜의 달이 바뀌었습니다. 한 번 더 저장을 눌러 주세요.','The month changed. Please press save again.','Cambió el mes. Guarde otra vez.')); return; }
    BUSY = true; $('invSave').disabled = true; var now = Date.now(), old = F.id ? DATA[F.id] : null, id = F.id || 'i' + now + Math.floor(Math.random() * 900 + 100);
    var v = { from:F.from, to:F.to, driver:F.driver, recv:String(F.recv || '').trim(), note:String(F.note || '').trim(), lines:F.lines.map(function(l){ var r = { n:String(l.n).trim().slice(0, 140), qty:+l.qty, unit:l.unit }; ['img','u','t','src'].forEach(function(k){ if (l[k]) r[k] = l[k]; }); if (has(l)) r.p = +l.p; return r; }) };
    if (old) { v['hist/h' + now] = { by:meName(), at:now, was:JSON.stringify({ from:old.from, to:old.to, driver:old.driver, recv:old.recv || '', note:old.note || '', lines:(old.lines || []).map(function(l){ return [l.n, l.qty, l.unit, has(l) ? l.p : '']; }) }) }; }
    else { v.no = newNo(F.date, F.to, all().map(function(x){ return x.no; })); v.date = F.date; v.by = meName(); v.at = now; }
    var mon = MON; FB.update(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + mon + '/' + id), v).then(function(){ F = null; try { localStorage.removeItem(K); } catch(e){} close(); $('secInv').open = true; draw(); doc(id); }).catch(function(e){ alert('❌ ' + (e.message || e)); }).then(function(){ BUSY = false; if ($('invSave')) $('invSave').disabled = false; });
  }
  function paper(v){ return '<h2>KIMCHI MART · STORE DELIVERY INVOICE' + (v.void ? ' (VOID)' : '') + '</h2><p><b>' + esc(v.no) + '</b> · ' + esc(v.date) + '<br>From: <b>' + esc(v.from) + '</b> → To: <b>' + esc(v.to) + '</b><br>Driver: <b>' + esc(v.driver) + '</b>' + (v.recv ? ' · Received by: <b>' + esc(v.recv) + '</b>' : '') + (v.note ? '<br>Note: ' + esc(v.note) : '') + '</p><table><tr><th>#</th><th></th><th>Item</th><th class="q">Qty</th><th class="q">Amount</th></tr>' + (v.lines || []).map(function(l, i){ return '<tr><td>' + (i + 1) + '</td><td class="im">' + KMTruck.ui.pic(l, 'ip') + '</td><td>' + esc(l.n) + '</td><td class="q">' + num(l.qty) + ' ' + esc(l.unit) + '</td><td class="q">' + (has(l) ? usd(amt(l)) + '<br><small>@ ' + usd(+l.p) + '</small>' : '-') + '</td></tr>'; }).join('') + '<tr><td></td><td></td><td><b>TOTAL</b></td><td></td><td class="q">' + usd(total(v.lines)) + '</td></tr></table>' + (noP(v.lines) ? '<p>* ' + noP(v.lines) + ' item(s) without a price, not in the total</p>' : ''); }
  function doc(id){ var v = Object.assign({ id:id }, DATA[id]); if (!v.no) return; var hs = Object.keys(v.hist || {}).length;
    $('invOv').innerHTML = '<div class="inv-p"><div class="inv-h"><b>🧾 ' + esc(v.no) + '</b><button data-inv="close">✕</button></div><div class="inv-doc">' + paper(v) + '</div><div class="tn">' + L3('작성','Saved by','Guardado por') + ': ' + esc(v.by) + ' ' + fmtTime(v.at) + (hs ? ' · ' + L3('고침 ' + hs + '번','edited ' + hs + 'x','editado ' + hs + 'x') : '') + (v.void ? '<br>' + L3('취소','Void','Anulada') + ': ' + esc(v.void.by) + ' ' + fmtTime(v.void.at) + ' · ' + esc(v.void.why) : '') + '</div><div class="inv-f"><button data-inv="p1" data-id="' + esc(id) + '">🖨 ' + L3('인쇄','Print','Imprimir') + '</button>' + (mine(v) && !v.void ? '<button data-inv="edit" data-id="' + esc(id) + '">✏️ ' + L3('고치기','Edit','Editar') + '</button><button data-inv="void" data-id="' + esc(id) + '">🚫 ' + L3('취소 처리','Void','Anular') + '</button>' : '') + '</div></div>';
    $('invOv').style.display = 'block'; document.body.style.overflow = 'hidden'; }
  function print(vs){ var w = window.open('', '_blank'); if (!w) { alert(t('popupBlock')); return; } var base = location.href.replace(/[^/]*$/, '');
    w.document.write('<meta charset="utf-8"><title>Store Delivery Invoice</title><style>body{font-family:Arial,"Malgun Gothic",sans-serif;font-size:14px}h2{font-size:18px;margin:0 0 6px}section{page-break-after:always}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:4px 7px;text-align:left}.q{text-align:right;font-weight:700;white-space:nowrap}.im{width:44px}.ip{width:40px;height:40px;object-fit:contain}.sg{margin-top:34px;display:flex;gap:40px}.sg div{flex:1;border-top:1px solid #000;padding-top:4px}</style>' + vs.map(function(v){ return '<section>' + paper(v).replace(/loading="lazy" /g, '').replace(/src="\.\//g, 'src="' + base) + '<div class="sg"><div>Delivered by</div><div>Received by</div></div></section>'; }).join('')); w.document.close(); setTimeout(function(){ try { w.print(); } catch(e){} }, 800); }

  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-inv]'); if (!b) return; var a = b.getAttribute('data-inv'), i = +b.getAttribute('data-i'), id = b.getAttribute('data-id'), l = F && F.lines && F.lines[i];
    if (a === 'new') { open.to = b.getAttribute('data-to') || ''; open(); } else if (a === 'close') close(); else if (a === 'list' || a === 'sum') { TAB = a; draw(); } else if (a === 'open') doc(id);
    else if (a === 'edit') open(Object.assign({ id:id }, DATA[id])); else if (a === 'p1') print([DATA[id]]); else if (a === 'print') print(show().filter(function(v){ return !v.void; })); else if (a === 'save') save();
    else if (a === 'void') { var why = (prompt(L3('취소하는 이유를 적어 주세요','Reason for voiding','Motivo de anulación')) || '').trim(); if (why) FB.update(FB.ref(FB.db, 'dispatch/lasolas/invoices/' + MON + '/' + id), { void:{ by:meName(), at:Date.now(), why:why.slice(0, 200) } }).then(function(){ doc(id); }).catch(function(e){ alert('❌ ' + (e.message || e)); }); }
    else if (a === 'csv') { var u = URL.createObjectURL(new Blob([csv(show())], { type:'text/csv' })), k = document.createElement('a'); k.href = u; k.download = 'store-delivery-' + MON + (FIL ? '-' + FIL.replace(/ /g, '-') : '') + '.csv'; document.body.appendChild(k); k.click(); k.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 5000); }
    else if (a === 'cam') $('invFile').click(); else if (a === 'add') { var n = $('invFind').value.trim(); n ? add(n) : $('invFind').focus(); } else if (a === 'sug') add(b.getAttribute('data-n'), b.getAttribute('data-m'));
    else if (l) { if (a === 'mi' || a === 'pl') l.qty = Math.max(0, Math.round(((+l.qty || 0) + (a === 'pl' ? 1 : -1)) * 1000) / 1000) || ''; if (a === 'un') { l.unit = UN[(UN.indexOf(l.unit) + 1) % UN.length]; var kp = known(l); if (l.ap || kp !== '') { l.p = kp; l.ap = kp !== '' ? 1 : 0; } } if (a === 'rm') { if (l.src) (F.drop = F.drop || []).push(l.src); F.lines.splice(i, 1); } lines(); }
  });
  document.addEventListener('change', function(e){ var x = e.target, f = x.getAttribute('data-f'), cn = x.getAttribute('data-ln'); if (F && cn != null && F.lines[cn]) { var cl = F.lines[cn]; if (cl.ap || !cl.p) { cl.p = known(cl); cl.ap = cl.p !== '' ? 1 : 0; var ci = document.querySelector('[data-lp="' + cn + '"]'); if (ci) { ci.value = cl.p; ci.dispatchEvent(new Event('input', { bubbles:true })); cl.ap = cl.p !== '' ? 1 : 0; } } return; } if (x.id === 'invMon') sub(x.value); else if (x.id === 'invFil') { FIL = x.value; draw(); }
    else if (x.id === 'invFile') { var p = x.files && x.files[0]; x.value = ''; if (p) compress(p, 260, .55).then(function(d){ add($('invFind').value.trim(), '', d); }, function(){ alert(L3('사진을 읽지 못했습니다.','Could not read the photo.','No se pudo leer la foto.')); }); }
    else if (F && f === 'to') { F.to = x.value; if (!F.id) { F.drop = []; if (F.from === F.to) { F.from = F.to === 'LAS OLAS' ? 'HOLLYWOOD' : 'LAS OLAS'; $('invOv').querySelector('[data-f=from]').value = F.from; } pull(); fill(); } lines(); } });
  document.addEventListener('input', function(e){ if (!F) return; var x = e.target, f = x.getAttribute('data-f'), n = x.getAttribute('data-ln'), q = x.getAttribute('data-lq'), pr = x.getAttribute('data-lp'); setTimeout(function(){ var i = q != null ? q : pr, c = i != null && F && F.lines[i] && document.querySelector('[data-la="' + i + '"]'); if (c) { c.textContent = has(F.lines[i]) ? usd(amt(F.lines[i])) : '-'; tot(); } }, 0); if (pr != null) { F.lines[pr].p = price(x.value); F.lines[pr].ap = 0; keep(); } else if (x.id === 'invFind') sug(); else if (f && f !== 'to') { F[f] = x.value; keep(); } else if (n != null) { F.lines[n].n = x.value; keep(); } else if (q != null) { F.lines[q].qty = String(x.value).replace(',', '.').trim(); x.style.borderColor = +F.lines[q].qty > 0 ? '' : '#dc2626'; keep(); } });
  window.invRender = function(){ if (!OFF && FB) sub(MON || today().slice(0, 7)); else draw(); };
  MON = today().slice(0, 7); var m0 = MON; MON = ''; if (FB) sub(m0); else { MON = m0; draw(); }
})();
