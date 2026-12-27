/* 📅 지점간 배송 — 월별 캘린더 (2026-12-22 사장님 "월별 캘린더에서 클릭하면 각 지점의 요청들이 보이게")
   · 매일 요청 daily · 발송 주문서 orders · Route 요청 shareOrders · 채팅방 Supply Request / Need and over stock — 모두 '올린 날' 칸에 보인다
   · 보기 전용. 최근 날은 이미 받아 둔 것(KMTruck.ui.all)을 쓰고, 지난 날은 하루에 한 번만 받아 사진을 뺀 채 폰에 남긴다(통신량) */
(function(){
  'use strict';
  var FIRST = '2026-12-22', PC = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function addMonth(m, n){ var y = +m.slice(0, 4), k = +m.slice(5) - 1 + n; y += Math.floor(k / 12); k = ((k % 12) + 12) % 12; return y + '-' + pad(k + 1); }
  function daysIn(m){ var n = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), o = []; for (var i = 1; i <= n; i++) o.push(m + '-' + pad(i)); return o; }
  function firstDow(m){ return new Date(m + '-01T12:00:00Z').getUTCDay(); }
  // 주문 번호(push id) 앞 8자리가 시각이라 한 달치만 골라 받을 수 있다
  function pushKey(ts){ var s = ''; for (var i = 0; i < 8; i++) { s = PC.charAt(ts % 64) + s; ts = Math.floor(ts / 64); } return s; }
  function norm(b){ b = String(b || '').toUpperCase().replace(/_/g, ' ').trim(); return b === 'LASOLAS' ? 'LAS OLAS' : b === 'PEMBROKE' ? 'PEMBROKE PINES' : b; }
  // 한 달치를 { 날짜: [요청] } 으로 — k: d 매일 요청 · o 주문서 · r Route
  function collect(m, daily, orders, rounds, items, dayKey){
    var out = {}, put = function(d, x){ if (d.slice(0, 7) === m && x.branch) (out[d] = out[d] || []).push(x); };
    Object.keys(daily || {}).forEach(function(d){ var v = daily[d] || {}; Object.keys(v).forEach(function(id){ var x = v[id]; if (x && x.item && !x.del) put(x.at ? dayKey(x.at) : d, Object.assign({}, x, { id:id, k:'d', day:d, branch:norm(x.branch) })); }); });
    Object.keys(orders || {}).forEach(function(id){ var x = orders[id]; if (x && x.item && x.at) put(dayKey(x.at), { id:id, k:'o', item:x.item, qty:x.qty || '', branch:norm(x.branch), by:x.by, at:x.at, st:x.status, note:x.note, pc:x.photoCount > 0 ? 1 : 0 }); });
    Object.keys(rounds || {}).forEach(function(id){ var o = rounds[id]; if (id.charAt(0) === '_' || !o || !o.hub) return; var it = (items || {})[o.itemKey] || {};
      Object.keys(o.wants || {}).forEach(function(b){ var w = o.wants[b] || {}; if (!(+w.qty > 0) || !w.at || norm(b) === 'LAS OLAS') return;
        put(typeof w.at === 'number' ? dayKey(w.at) : String(w.at).slice(0, 10), { id:id + b, k:'r', item:o.name || it.name || '?', ko:o.nameKr || it.nameKr, src:o.image || it.image || '', qty:+w.qty, unit:'EA', branch:norm(b), by:w.by, at:typeof w.at === 'number' ? w.at : 0, st:(o.received || {})[b] ? 'received' : o.status === 'done' ? 'shipping' : o.status }); }); });
    return out;
  }
  function slim(v){ var o = {}; Object.keys(v || {}).forEach(function(id){ var x = v[id]; if (!x || !x.item || x.del) return; o[id] = { item:x.item, qty:x.qty || 0, branch:x.branch, by:x.by || '', at:x.at || 0, st:x.st || '' }; if (x.chat) o[id].chat = 1; if (x.rm) o[id].rm = x.rm; if (x.ord) o[id].ord = 1; }); return o; }
  window.KMCal = { addMonth:addMonth, daysIn:daysIn, firstDow:firstDow, pushKey:pushKey, collect:collect, slim:slim };
  if (typeof document === 'undefined' || !document.getElementById('calBox')) return;

  var box = document.getElementById('calBox'), today = function(){ return KMDelivery.dayKey(Date.now()); }, M = today().slice(0, 7), DAY = '', PICK = '', OLD = {}, FULLDAY = {}, ORD = {}, ROOM = {}, FAIL = {}, WAIT = {}, SEEN = false;
  var CODE = { 'HOLLYWOOD':['HW','#1565c0'], 'PEMBROKE PINES':['PB','#c2410c'], 'CORAL SPRINGS':['CS','#15803d'], 'LAS OLAS':['LO','#7e22ce'], 'MIAMI':['MI','#be185d'], 'PALM BEACH':['WP','#475569'] };
  function code(b){ return CODE[b] || [b.slice(0, 2), '#475569']; }
  function loc(){ return LANG === 'ko' ? 'ko-KR' : LANG === 'es' ? 'es-US' : 'en-US'; }
  function fmt(d, o){ o.timeZone = 'UTC'; return new Date(d + 'T12:00:00Z').toLocaleDateString(loc(), o); }
  function shops(){ return KMTruck.SHOPS.concat(['PALM BEACH']); }
  function redo(k, p){ if (WAIT[k]) return; WAIT[k] = 1; p().then(function(){ delete FAIL[k]; }, function(e){ console.warn('[cal]', k, e && e.message); FAIL[k] = 1; }).then(function(){ delete WAIT[k]; draw(); }); }

  function load(){
    if (!FB || !SEEN || !KMTruck.ui.ok()) return;
    var all = KMTruck.ui.all(), td = today();
    daysIn(M).concat([addMonth(M, 1) + '-01']).forEach(function(d){   // 오후 3시 뒤 요청은 다음 날 차에 저장되므로 하루 더
      if (d < FIRST || d >= td || all[d] || OLD[d] || FAIL['d' + d]) return;
      try { var c = JSON.parse(localStorage.getItem('truck.cal.' + d) || 'null'); if (c) { OLD[d] = c; return; } } catch(e){}
      redo('d' + d, function(){ return day(d); });
    });
    Object.keys(KMTruck.ROOMS).forEach(function(r){ var k = r + M, mm = M; if (ROOM[k] || FAIL['c' + M + r]) return;
      redo('c' + mm + r, function(){ return FB.get(FB.query(FB.ref(FB.db, 'chat/messages/' + r), FB.orderByKey(), FB.startAt('m' + Date.parse(mm + '-01T00:00:00Z')), FB.endAt('m' + Date.parse(addMonth(mm, 1) + '-02T00:00:00Z')))).then(function(s){ ROOM[k] = KMTruck.roomPosts(r, s.val()); }); }); });
    // 주문서는 화면이 최근 300건을 이미 갖고 있다. 그보다 앞 달만 따로 받는다
    var ks = Object.keys(ORDERS), from = pushKey(Date.parse(M + '-01T00:00:00Z')), to = pushKey(Date.parse(addMonth(M, 1) + '-02T00:00:00Z'));
    if (LOAD_STATE === 'ok' && ks.length >= 300 && !ORD[M] && !FAIL['o' + M] && ks.sort()[0] > from)
      redo('o' + M, function(){ var mm = M; return FB.get(FB.query(FB.ref(FB.db, 'dispatch/lasolas/orders'), FB.orderByKey(), FB.startAt(from), FB.endAt(to))).then(function(s){ ORD[mm] = s.val() || {}; }); });
  }
  function day(d){ return FB.get(FB.ref(FB.db, 'dispatch/lasolas/daily/' + d)).then(function(s){
    var v = s.val() || {}, sl = slim(v); OLD[d] = v; FULLDAY[d] = 1;
    if (Object.keys(sl).every(function(k){ return sl[k].st; })) try { localStorage.setItem('truck.cal.' + d, JSON.stringify(sl)); } catch(e){} }); }   // 다 답한 날만 남긴다
  function data(){
    var all = Object.assign({}, OLD, KMTruck.ui.all());
    var posts = TALK.filter(function(m){ return KMDelivery.dayKey(m.ts) >= FIRST; }); Object.keys(ROOM).forEach(function(k){ if (k.slice(-7) === M) posts = posts.concat(ROOM[k]); });
    all = KMTruck.withTalk(all, posts, 0);   // 하루 반이 지난 채팅 요청도 남아 보인다
    return collect(M, all, Object.assign({}, ORD[M], ORDERS), ROUTE_ROUNDS, ROUTE_ITEMS, KMDelivery.dayKey);
  }
  function state(x){
    if (x.k === 'd') return x.st === 'pick' ? ['p', '✅ ' + L3('완료','Done','Listo')] : x.st === 'none' ? ['n', '❌ ' + L3('없음','Not available','No hay')] : x.st === 'order' ? ['o', x.ord ? '🛒 ' + L3('오더했음','Ordered','Pedido hecho') : '🛒 ' + L3('자체 오더 필요','Order it yourself','Pídalo su tienda')] : x.rm && x.day < FIRST ? ['', ''] : ['', '⏳ ' + L3('답 기다림','Waiting for answer','Esperando respuesta')];
    if (x.k === 'o') return x.st === 'sent' ? ['p', '📤 ' + t('fSent')] : x.st === 'prepared' ? ['p', '👨‍🍳 ' + t('fPrep')] : x.st === 'inprogress' ? ['', '👀 ' + t('fProg')] : ['', '🛒 ' + t('fReq')];
    return x.st === 'received' ? ['p', '✅ ' + L3('받았음','Received','Recibido')] : x.st === 'cancelled' ? ['n', '✕ ' + L3('취소됨','Cancelled','Cancelado')] : ['', routeStageTxt(x.st)];
  }
  function photo(x){ if (x.k === 'r') return /^(https:\/\/|\.?\/?[\w-]+\/)/.test(x.src) ? '<img class="tkp" loading="lazy" src="' + esc(x.src) + '" alt="">' : '<span class="tkp np">📦</span>'; if (x.k === 'o' && x.pc) return '<span class="tkp np">📷</span>'; return KMTruck.ui.pic(x, 'tkp'); }
  function row(x){ var s = state(x), q = String(x.qty || '');
    return '<div class="tkr ' + s[0] + '"><span data-cp="' + (x.pc ? esc(x.id) : '') + '">' + photo(x) + '</span><div class="tkn"><b>' + esc((LANG === 'ko' && x.ko) || x.item) + '</b>' + (window.KMEsEn && !x.img && !x.ko && !x.src ? KMEsEn.line(x.item) : '') + '<small>' + esc(x.by || '') + (x.at ? ' · ' + fmtTime(x.at) : '') + (x.rm ? ' · <a href="./chat.html?room=' + esc(x.rm) + '">' + esc(KMTruck.ROOMS[x.rm] || '') + ' ›</a>' : '') + '</small>' + (x.note ? '<small>📝 ' + esc(x.note) + '</small>' : '') + '<small class="cst">' + s[1] + '</small></div><b class="tkq">' + esc(q) + (q && x.k !== 'o' ? '<small> ' + esc(x.unit || 'EA') + '</small>' : '') + '</b>' +
      Object.keys(x.rep || {}).sort().map(function(k){ var r = x.rep[k]; return '<div class="tkm"><small>' + esc(r.by) + ' · ' + fmtTime(r.at) + '</small><br>' + esc(r.text) + '</div>'; }).join('') + '</div>'; }
  function group(l){ var o = {}; l.forEach(function(x){ (o[x.branch] = o[x.branch] || []).push(x); }); return Object.keys(o).sort(function(a, b){ var s = shops(), i = s.indexOf(a), j = s.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); }).map(function(b){ return [b, o[b]]; }); }

  function draw(){
    load(); var D = data(), td = today(), tot = {}, h = '', w, i;
    Object.keys(D).forEach(function(d){ D[d].forEach(function(x){ tot[x.branch] = (tot[x.branch] || 0) + 1; }); });
    h += '<div class="calh"><button data-cm="-1" aria-label="prev">‹</button><b>📅 ' + esc(fmt(M + '-01', { year:'numeric', month:'long' })) + '</b><button data-cm="1" aria-label="next">›</button></div>';
    h += '<div class="call">' + shops().filter(function(b){ return tot[b] || KMTruck.SHOPS.indexOf(b) >= 0; }).map(function(b){ var c = code(b); return '<button data-cb="' + b + '" class="' + (PICK === b ? 'on' : '') + '" style="--c:' + c[1] + '"><i>' + c[0] + '</i> ' + b + ' <b>' + (tot[b] || 0) + '</b></button>'; }).join('') + '</div>';
    h += '<div class="calg">'; for (i = 0; i < 7; i++) h += '<span class="calw">' + esc(fmt('2026-11-0' + (i + 1), { weekday:'short' })) + '</span>';
    for (i = firstDow(M); i > 0; i--) h += '<span></span>';
    daysIn(M).forEach(function(d){ var l = (D[d] || []).filter(function(x){ return !PICK || x.branch === PICK; });
      h += '<button class="cald' + (d === td ? ' td' : '') + (d === DAY ? ' on' : '') + (l.length ? '' : ' e') + '" data-cd="' + d + '"><em>' + (+d.slice(8)) + '</em>' + group(l).map(function(g){ var c = code(g[0]); return '<span style="--c:' + c[1] + '"><u>' + c[0] + '</u><s>' + esc(g[0]) + '</s><b>' + g[1].length + '</b></span>'; }).join('') + '</button>'; });
    h += '</div>';
    var bad = Object.keys(FAIL).some(function(k){ return k.slice(1, 8) === M; });
    if (bad) h += '<button class="calr" data-cr="1">⚠️ ' + L3('일부 날짜를 불러오지 못했습니다. 눌러서 다시 받기','Some days did not load. Tap to retry','Algunos días no cargaron. Toque para reintentar') + '</button>';
    else if (Object.keys(WAIT).length) h += '<div class="tn">⏳</div>';
    if (DAY && DAY.slice(0, 7) === M) { var s = (D[DAY] || []).filter(function(x){ return !PICK || x.branch === PICK; });
      h += '<div id="calDay"><div class="tkd">' + esc(fmt(DAY, { weekday:'long', month:'long', day:'numeric' })) + ' · ' + L3('요청 ' + s.length + '개', s.length + (s.length === 1 ? ' request' : ' requests'), s.length + (s.length === 1 ? ' pedido' : ' pedidos')) + '</div>' +
        (group(s).map(function(g){ return '<div class="calb" style="--c:' + code(g[0])[1] + '">' + esc(g[0]) + ' <b>' + g[1].length + '</b></div>' + g[1].sort(function(a, b){ return (a.at || 0) - (b.at || 0); }).map(row).join(''); }).join('') || '<div class="tn">' + L3('이 날은 요청이 없습니다','No requests on this day','Sin pedidos este día') + '</div>') + '</div>'; }
    if (h !== draw.h) { draw.h = h; box.innerHTML = h; }
  }
  var T = 0; window.calDraw = function(){ clearTimeout(T); T = setTimeout(draw, 150); };
  box.addEventListener('click', function(e){
    var b = e.target.closest('[data-cm],[data-cb],[data-cd],[data-cr],[data-cp]'); if (!b) return; var g = function(k){ return b.getAttribute('data-c' + k); };
    if (g('m')) { M = addMonth(M, +g('m')); DAY = ''; draw(); }
    else if (g('b')) { PICK = PICK === g('b') ? '' : g('b'); draw(); }
    else if (g('r')) { FAIL = {}; draw(); }
    else if (g('d')) { DAY = DAY === g('d') ? '' : g('d'); var d = DAY; if (d && OLD[d] && !FULLDAY[d] && !KMTruck.ui.all()[d] && FB) redo('d' + d, function(){ return day(d); }); draw(); var p = document.getElementById('calDay'); if (p) p.scrollIntoView({ behavior:'smooth', block:'nearest' }); }
    else if (g('p')) viewPics(g('p'));
    else if (b.hasAttribute('data-cp')) { var im = b.querySelector('img'); if (im) openLightbox([im.src]); }
  });
  if (window.IntersectionObserver) { var io = new IntersectionObserver(function(es){ if (es.some(function(x){ return x.isIntersecting; })) { io.disconnect(); SEEN = true; draw(); } }); io.observe(box); } else SEEN = true;
  draw();
})();
