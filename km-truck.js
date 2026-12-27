/* 🚚 매일 9:30 차 — 오늘 필요한 물건 (2026-12-22 사장님)
   "각 지점에서 어떤 물건이 필요하다는 데일리 요청을 쉽게 — 사진, 이름, 수량. 내가 픽업해 주고, 못 한 것은 없음 / 오더 필요로 답장"
   · 저장  dispatch/lasolas/daily/{뉴욕 날짜 = 그날 9:30 차}/{id} = { item, ko, img|t, qty, unit, branch, by, at, st, ansBy, ansAt, ord, del }
     img = planogram-std 사진 번호 · t = 직접 찍은 작은 사진(큰 사진은 dispatchPhotos/{id})
   · 지점은 한 번에 보내고, 사장님께 1:1 한 줄. 사장님이 픽업/없음/오더 필요를 누르거나 답글을 쓰면 요청한 사람에게 1:1 한 줄 + 알림 */
(function(){
  'use strict';
  var OUT = 9 * 60 + 30, END = 15 * 60,   // 배송 중에 온 요청도 오늘 것. 복귀를 눌렀거나 오후 3시가 지나면 다음 차
     SHOPS = ['HOLLYWOOD','PEMBROKE PINES','CORAL SPRINGS','LAS OLAS','MIAMI'];   // 마이애미는 맨 끝
  function nyMin(now){ var p = new Date(now).toLocaleTimeString('en-GB', { timeZone:'America/New_York', hour:'2-digit', minute:'2-digit' }).split(':'); return (+p[0] % 24) * 60 + (+p[1]); }
  function nextTruck(now, back){ var d = KMDelivery.dayKey(now); if (!back && nyMin(now) < END) return d; var n = new Date(d + 'T12:00:00Z'); n.setUTCDate(n.getUTCDate() + 1); return n.toISOString().slice(0, 10); }
  // 보여 줄 날: 오늘·다음 차 + 아직 답 안 한 지난 날
  function showDays(all, now){ var cur = KMDelivery.dayKey(now); return Object.keys(all || {}).filter(function(d){ var v = live(all[d]); return v.length && (d >= cur || v.some(function(x){ return !x.st; })); }).sort(); }
  function live(day){ return Object.keys(day || {}).map(function(k){ return Object.assign({ id:k }, day[k]); }).filter(function(x){ return x.item && !x.del; }).sort(function(a, b){ return (a.st ? 1 : 0) - (b.st ? 1 : 0) || a.at - b.at; }); }
  // 첫 화면은 지점마다 개수만, 누르면 그 지점 목록 (2026-12-22 사장님 "너무 길게 늘어질 거야"). 지난 날은 답 안 한 것만 센다
  function pickDay(all, d, b, cur){ return live(all[d]).filter(function(x){ return x.branch === b && (d >= cur || !x.st); }); }
  function count(all, b, now){ var cur = KMDelivery.dayKey(now), n = 0, w = 0; showDays(all, now).forEach(function(d){ pickDay(all, d, b, cur).forEach(function(x){ n++; if (!x.st) w++; }); }); return { n:n, wait:w }; }
  function toOrder(all){ var o = []; Object.keys(all || {}).sort().forEach(function(d){ live(all[d]).forEach(function(x){ if (x.st === 'order' && !x.ord) o.push(Object.assign({ day:d }, x)); }); }); return o; }
  // 채팅으로 온 요청도 그 지점 칸에: 사진마다 한 줄, 글만 있으면 한 줄 (사장님·본사 글은 제외)
  function withTalk(raw, talk, now){
    var all = {}; Object.keys(raw || {}).forEach(function(d){ all[d] = Object.assign({}, raw[d]); });
    (talk || []).forEach(function(m){ var ph = (m.photos || []).map(function(p){ return typeof p === 'string' ? p : (p && p.url) || ''; }).filter(Boolean), tx = String(m.text || '').replace(/^🙋\s*/, '').trim(), b = brN(m.senderBranch);
      if (now - m.ts > 36 * 3600000 || SHOPS.indexOf(b) < 0 || /^(OWNER|EXECUTIVE)$/i.test(m.senderRole || '') || /^(DJ|HQ)\b/i.test(m.sender || '')) return;
      var d = nextTruck(m.ts); (ph.length ? ph : ['']).forEach(function(u, i){ var id = 'c' + m.ts + (i ? '_' + i : ''); if ((all[d] || {})[id]) return;
        var x = { item:(tx || 'See photo') + (ph.length > 1 ? ' (' + (i + 1) + '/' + ph.length + ')' : ''), qty:0, unit:'EA', branch:b, by:m.sender, at:m.ts, chat:1 }; if (u) x.u = u; if (m.rm) x.rm = m.rm; (all[d] = all[d] || {})[id] = x; }); });
    return all;
  }
  // 🧺 Supply Request · 📦 Need and over stock 채팅방에 사람이 쓴 글도 여기로 (2026-12-22 사장님 "반드시 이쪽으로 모이도록"). 앱이 자동으로 올린 글(meta.kind: Route·재고 스캔)은 제외
  var ROOMS = { supply_req:'🧺 Supply Request', need_overstock:'📦 Need and over stock' };
  function roomPosts(rm, v){ return Object.keys(v || {}).map(function(k){ return v[k]; }).filter(function(m){ return m && m.ts && !(m.meta && m.meta.kind) && KMDelivery.isTalk(m); }).map(function(m){ return Object.assign({}, m, { rm:rm }); }); }
  function brN(b){ b = String(b || '').toUpperCase().replace(/_/g, ' ').trim(); return b === 'LASOLAS' ? 'LAS OLAS' : b === 'PEMBROKE' ? 'PEMBROKE PINES' : b; }
  // ✏️ 요청한 사람은 언제든 고치거나 취소 (2026-12-23 사장님). 이미 답한 요청을 요청한 사람이 고치면 다시 '답할 것'이 된다. 바뀐 것이 없으면 null
  function same(a, b){ var n = function(v){ return String(v || '').trim().toLowerCase().replace(/\s+/g, ' '); }; return !!n(a) && n(a) === n(b); }
  function editPatch(x, v, me, now){
    var it = String(v.item || '').trim().slice(0, 120), q = +v.qty || 0, un = v.unit || 'EA', nn = it !== x.item && it !== x.ko; if (!it || (!nn && q === (+x.qty || 0) && un === (x.unit || 'EA'))) return null;
    var p = { qty:q, unit:un, ed:{ by:me, at:now, was:((nn ? x.item : '') + (+x.qty > 0 ? ' x' + x.qty + (x.unit && x.unit !== 'EA' ? ' ' + x.unit : '') : '')).trim() }, seenBy:null, seenAt:null };
    if (nn) { p.item = it; p.ko = null; } if (x.st && same(x.by, me)) p.st = p.ansBy = p.ansAt = p.ord = null; return p;
  }
  window.KMTruck = { same:same, editPatch:editPatch, count:count, withTalk:withTalk, nextTruck:nextTruck, showDays:showDays, live:live, toOrder:toOrder, roomPosts:roomPosts, ROOMS:ROOMS, SHOPS:SHOPS };
  if (typeof document === 'undefined' || !document.getElementById('truckBoxes')) return;

  var RAW = {}, ALL = {}, OK = false, ERR = false, CATS = null, FULL = null, CAT = '', CART = [], BIG = {}, BUSY = false, BR = '', SEL = '';
  try { CART = JSON.parse(localStorage.getItem('truck.cart') || '[]') || []; } catch(e){}
  var $ = function(i){ return document.getElementById(i); };
  function keep(){ try { localStorage.setItem('truck.cart', JSON.stringify(CART)); } catch(e){} }
  /* 📷 2026-12-25 "키우니 사진이 흐리네??" — 담아 둔 목록(CART)은 폰에 저장되는데 큰 사진(BIG)은 화면 안에만 있어서,
     보내기 전에 화면이 새로 열리면(앱 업데이트·폰 잠금) 큰 사진이 사라지고 200px 작은 사진이 '큰 사진' 자리에 저장됐다.
     큰 사진도 폰에 같이 저장해 두었다가 다시 꺼낸다. 목록에서 빠진 사진은 지운다. */
  function keepBig(k, v){ try { localStorage.setItem('truck.big.' + k, v); } catch(e){ console.warn('[truck big photo]', e); } }
  function syncBig(){ try { var live = {}; CART.forEach(function(c){ if (c.k) live['truck.big.' + c.k] = 1; });
    for (var i = localStorage.length - 1; i >= 0; i--){ var key = localStorage.key(i); if (!/^truck\.big\./.test(key || '')) continue; if (!live[key]) localStorage.removeItem(key); else if (!BIG[key.slice(10)]) BIG[key.slice(10)] = localStorage.getItem(key); } } catch(e){} }
  syncBig();
  function dayName(d){ return new Date(d + 'T12:00:00Z').toLocaleDateString(LANG === 'ko' ? 'ko-KR' : LANG === 'es' ? 'es-US' : 'en-US', { weekday:'short', month:'short', day:'numeric', timeZone:'UTC' }); }
  function pic(x, c){ var u = /^[0-9a-f]{16,}$/i.test(x.img || '') ? './planogram-std/img/' + x.img + '.jpg' : /^https:\/\/firebasestorage\.googleapis\.com\//.test(x.u || '') ? esc(x.u) : /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.t || '') ? x.t : ''; if (/^e:/.test(x.img || '')) return '<span class="' + c + ' np">' + esc(x.img.slice(2)) + '</span>'; return u ? '<img class="' + c + '" loading="lazy" src="' + u + '" alt="">' : '<span class="' + c + ' np">📦</span>'; }
  function boss(){ var m = {}; try { m = JSON.parse(localStorage.getItem('chat.me')) || {}; } catch(e){} return isDrv() && brN(m.branch) !== 'LAS OLAS'; }   // 라스올라스 관리자는 요청 칸이 먼저
  function truckDay(){ return nextTruck(Date.now(), CARS.length > 0 && CARS.every(function(c){ return (c.arrive || {}).BACK; }))   /* 두 대면 모두 복귀해야 다음 차 */; }
  function nm(x){ return esc((LANG === 'ko' && x.ko) || x.item); }
  function en(s){ return window.KMEsEn ? KMEsEn.line(s) : ''; }   // 스페인어로 쓴 글 밑에 영어 (2026-12-24 사장님)
  function nme(x){ return x.img || x.ko ? '' : en(x.item); }
  var UN = ['EA','BOX','LB'];
  function qt(x){ return +x.qty > 0 ? esc(x.qty) + '<small> ' + esc(x.unit || 'EA') + '</small>' : ''; }
  function qs(x){ return +x.qty > 0 ? ' x' + x.qty + (x.unit && x.unit !== 'EA' ? ' ' + x.unit : '') : ''; }
  function parse(s){ var m = /^(.+?)\s*(?:[x×]\s*(\d+(?:\.\d+)?)|\s(\d+(?:\.\d+)?)\s*(ea|box|boxes|lb|lbs))$/i.exec(s); return m ? { item:m[1].trim(), qty:+(m[2] || m[3]), unit:/^b/i.test(m[4] || '') ? 'BOX' : /^l/i.test(m[4] || '') ? 'LB' : 'EA' } : { item:s, qty:'', unit:'EA' }; }

  function mix(){ ALL = withTalk(RAW, ROOMS_NOW.supply_req.concat(ROOMS_NOW.need_overstock, TALK), Date.now()); }
  var ROOMS_NOW = { supply_req:[], need_overstock:[] };
  // 채팅에서 온 줄은 처음 누를 때 요청으로 저장된다
  function base(d, id){ return (RAW[d] || {})[id] ? {} : Object.assign({}, (ALL[d] || {})[id]); }
  function boxes(){
    $('truckBoxes').innerHTML = SHOPS.map(function(b){ var c = count(ALL, b, Date.now());
      return '<button class="tkb' + (c.wait ? ' w' : c.n ? ' d' : '') + '" data-go="' + b + '"><span>' + b + '</span><b>' + (OK ? c.n : ERR ? '!' : '…') + '</b><i>' + (ERR && !OK ? L3('다시 열어 주세요','reopen page','abra de nuevo') : !OK ? '&nbsp;' : !c.n ? L3('요청 없음','no request','sin pedidos') : c.wait ? L3('답할 것 ' + c.wait, c.wait + ' to answer', c.wait + ' sin resp.') : L3('✓ 모두 답함','✓ all done','✓ listo')) + '</i></button>'; }).join('');
  }
  // 🖼 한눈에 보이는 요청 카드 (2026-12-26 사장님 "눈에 확 띄는 요청 리스트, 사진이 너무 작아"): 사진 크게 + 수량은 사진 위에 크게
  //    직접 찍은 사진은 200px 작은 것(t)만 목록에 있어 흐리다 → 화면에 보이는 카드만 큰 사진(dispatchPhotos)을 받아 바꾼다
  var HI = {}, EYE = window.IntersectionObserver ? new IntersectionObserver(function(l){ l.forEach(function(e){ if (!e.isIntersecting) return; EYE.unobserve(e.target); var id = e.target.getAttribute('data-hi'); if (HI[id] || !FB) return; HI[id] = 1;
    FB.get(FB.ref(FB.db, 'dispatchPhotos/' + id)).then(function(v){ v = v.val() || {}; var k = Object.keys(v)[0], u = k && v[k]; if (u && u.url) u = u.url; if (typeof u !== 'string' || !/^(https:|data:image\/)/.test(u)) return; HI[id] = u; document.querySelectorAll('img[data-hi]').forEach(function(m){ if (m.getAttribute('data-hi') === id) m.src = u; }); }).catch(function(){ delete HI[id]; }); }); }, { rootMargin:'200px' }) : null;
  function big(x, a, eb){ var p = pic(x, 'tkp'), own = !x.img && (x.t || x.u);
    if (/^<span/.test(p) && !x.img) p = '<span class="tkp tx">' + nm(x) + '</span>';                       // 사진이 없으면 이름을 크게
    else if (x.t && x.pc) p = p.replace('<img ', '<img data-hi="' + esc(x.id) + '" ').replace(/src="[^"]*"/, function(s){ return HI[x.id] && HI[x.id] !== 1 ? 'src="' + esc(HI[x.id]) + '"' : s; });
    return '<div class="tkw">' + (eb || '') + '<span class="tkb1' + (own ? ' own' : '') + '" data-pic="1"' + a + '>' + p + (+x.qty > 0 ? '<b class="tkq">' + qt(x) + '</b>' : '') + '</span></div>'; }
  function eye(){ if (EYE) document.querySelectorAll('img[data-hi]').forEach(function(m){ var h = HI[m.getAttribute('data-hi')]; if (!h) EYE.observe(m); }); }
  function row(x, d, drv, me){
    var s = x.st === 'pick' ? ['p', '✅ ' + L3('완료','Done','Listo')] : x.st === 'none' ? ['n', '❌ ' + L3('없음','Not available','No hay')] : x.st === 'order' ? ['o', '🛒 ' + L3('자체 오더 필요','Order it yourself','Pídalo su tienda')] : null;
    var a = ' data-d="' + d + '" data-id="' + esc(x.id) + '"', rb = '<button class="r" data-rep="1"' + a + '>💬 ' + L3('채팅','Chat','Chat') + '</button>' + (drv ? '<button class="r" data-memo="1"' + a + '>📝 ' + L3('메모','Memo','Nota') + '</button>' : ''), mine = same(x.by, me), eb = mine || drv ? '<button class="pe" data-ed="1"' + a + ' aria-label="' + L3('고치기·취소','Edit or cancel','Editar o cancelar') + '">✏️</button>' : '';
    return '<div class="tkr ' + (s ? s[0] : '') + '">' + big(x, a, eb) + '<div class="tkn"><b' + (x.item === 'See photo' ? ' class="sp"' : '') + '>' + nm(x) + '</b>' + nme(x) + '<small>' + esc(x.by) + ' · ' + fmtTime(x.at) + (x.rm ? ' · ' + esc(ROOMS[x.rm] || '') : '') + (x.seenBy && !x.st ? ' · 👀 ' + esc(x.seenBy) + L3(' 확인',' saw it',' lo vio') : '') + (x.ed ? '<br>✏️ ' + fmtTime(x.ed.at) + ' ' + L3('고침','changed','cambiado') + (x.ed.was ? ' (' + L3('전: ','was: ','antes: ') + esc(x.ed.was) + ')' : '') : '') + '</small></div>' + (x.memo && x.memo.text ? '<div class="tkm mm">📝 ' + esc(x.memo.text) + '<br><small>' + esc(x.memo.by) + '</small></div>' : '') +
      Object.keys(x.rep || {}).sort().map(function(k){ var r = x.rep[k]; return '<div class="tkm"><small>' + esc(r.by) + ' · ' + fmtTime(r.at) + '</small><br>' + esc(r.text) + en(r.text) + '</div>'; }).join('') +
      (s ? '<div class="tka"><span class="tks ' + s[0] + '">' + s[1] + '</span>' + (drv ? '<button data-ans=""' + a + '>↩</button>' : '') + '</div><div class="tka s">' + rb + '</div>'
         : drv ? '<div class="tka"><button class="p" data-ans="pick"' + a + '><i>✅</i>' + L3('완료','Done','Listo') + '</button><button class="n" data-ans="none"' + a + '><i>❌</i>' + L3('없음','None','No hay') + '</button><button class="o" data-ans="order"' + a + '><i>🛒</i>' + L3('자체 오더 필요','Order it yourself','Pídalo su tienda') + '</button></div><div class="tka s">' + rb + '</div>'
         : mine ? '<div class="tka"><button data-ed="1"' + a + '>✏️ ' + L3('고치기','Edit','Editar') + '</button><button data-rm="1"' + a + '>✕ ' + L3('취소','Cancel','Cancelar') + '</button></div><div class="tka s">' + rb + '</div>' : '') + '</div>';
  }
  function list(){
    var drv = isDrv(), me = meName(), days = showDays(ALL, Date.now()), cur = KMDelivery.dayKey(Date.now()), h = '';
    if (SEL) { days.forEach(function(d){ var m = pickDay(ALL, d, SEL, cur); if (!m.length) return;
        h += '<div class="tkd">🚚 ' + (d === cur ? L3('오늘 차','Today\'s truck','Camión de hoy') : d > cur ? L3('다음 차','Next truck','Próximo camión') : L3('답 안 한 지난 요청','Still not answered','Sin respuesta')) + ' · ' + dayName(d) + '</div><div class="tkgrid">' + m.map(function(x){ return row(x, d, drv, me); }).join('') + '</div>'; });
      if (!h) h = '<div class="empty">' + (ERR ? '⚠️ ' + L3('요청을 불러오지 못했습니다. 화면을 새로 열어 주세요.','Could not load the requests. Please reopen this page.','No se pudieron cargar los pedidos. Abra de nuevo.') : !OK ? '⏳' : L3('아직 들어온 요청이 없습니다','No requests yet','Aún no hay pedidos')) + '</div>';
      var c = count(ALL, SEL, Date.now()); $('tkOvT').innerHTML = esc(SEL) + '<small>' + (c.n ? L3('요청 ' + c.n + '개', c.n + ' requests', c.n + ' pedidos') + (c.wait ? ' · ' + L3('답할 것 ' + c.wait, c.wait + ' to answer', c.wait + ' sin resp.') : ' · ✓') : '') + '</small>'; }
    $('truckList').innerHTML = h; $('tkOv').style.display = SEL ? 'block' : 'none'; document.body.style.overflow = SEL || $('invOv').style.display === 'block' ? 'hidden' : '';
    var od = toOrder(ALL); $('truckOrder').innerHTML = !od.length ? '' : secHtml('order', '🛒 ' + L3('자체 오더 필요','Order it yourself','Pídalo su tienda') + ' (' + od.length + ')', '<div class="tkgrid">' + od.map(function(x){ /* 🔍 2026-12-25 "사진이 작아 무었인지 모르겠슴 사진 클릭하면 크게 보이게 해줘" — 아래 목록처럼 사진을 누르면 크게 */ return '<div class="tkr">' + big(x, ' data-d="' + x.day + '" data-id="' + esc(x.id) + '"') + '<div class="tkn"><b>' + nm(x) + '</b>' + nme(x) + '<small>' + esc(x.branch) + ' · ' + dayName(x.day) + '</small></div>' + (drv || same(x.by, me) ? '<div class="tka"><button class="p" data-ord="1" data-d="' + x.day + '" data-id="' + esc(x.id) + '">✅ ' + L3('오더했음','Ordered','Pedido hecho') + '</button></div>' : '') + '</div>'; }).join('') + '</div>');
    eye(); boxes(); if (window.calDraw) calDraw();
  }

  function form(){
    var d = truckDay();
    if (!BR) { var m = brNorm(meBranch()); BR = SHOPS.indexOf(m) >= 0 ? m : ''; }
    $('tkFor').textContent = d === KMDelivery.dayKey(Date.now()) && nyMin(Date.now()) >= OUT ? '🚚 ' + L3('오늘 배송 중','today, truck is out','hoy, en ruta') : L3('9:30 출발 · ' + dayName(d), 'leaves 9:30 AM · ' + dayName(d), 'sale 9:30 AM · ' + dayName(d));
    $('tkTitle').textContent = '➕ ' + L3('필요한 물건 요청','Request items','Pedir artículos');
    $('tkBr').innerHTML = '<option value="">' + L3('지점 선택','Choose store','Elija tienda') + '</option>' + SHOPS.map(function(b){ return '<option' + (b === BR ? ' selected' : '') + '>' + b + '</option>'; }).join('');
    $('tkCats').innerHTML = (CATS || []).map(function(c){ return '<button data-cat="' + c.id + '" class="' + (c.id === CAT ? 'on' : '') + '"><b>' + c.ic + '</b>' + esc(L3.apply(null, c.n)) + '</button>'; }).join('');
    $('tkFind').placeholder = L3('무엇이 필요한가요?','What do you need?','¿Qué necesita?'); $('tkGo').textContent = L3('보내기','Send','Enviar');
    grid(); cart();
  }
  function tile(x){ var n = 0; CART.forEach(function(c){ if (c.item === x[0] && c.img === x[2]) n = c.qty; }); return '<button class="tkt' + (n ? ' on' : '') + '" data-add="' + esc(JSON.stringify(x)) + '">' + pic({ img:x[2] }, 'tkg') + '<span>' + esc((LANG === 'ko' && x[1]) || x[0]) + '</span>' + (n ? '<em>' + esc(n) + '</em>' : '') + '</button>'; }
  function grid(){
    var q = $('tkFind').value.trim(), h = '';
    if (q) {
      if (!FULL) { h = '<div class="tn">⏳</div>'; loadAll(); }
      else { var w = q.toLowerCase().split(/\s+/), r = [];
        (CATS || []).forEach(function(c){ c.items.forEach(function(x){ var s = (x[0] + ' ' + x[1]).toLowerCase(); if (w.every(function(k){ return s.indexOf(k) >= 0; })) r.push(x); }); });
        for (var i = 0; i < FULL.length && r.length < 24; i++) { var s = FULL[i][0].toLowerCase(); if (w.every(function(k){ return s.indexOf(k) >= 0; })) r.push([FULL[i][0], '', FULL[i][1]]); }
        h = '<button class="tkt txt" data-add="' + esc(JSON.stringify([q, '', ''])) + '">➕<span>“' + esc(q) + '”</span></button>' + r.map(tile).join(''); }
    } else { var c = (CATS || []).filter(function(c){ return c.id === CAT; })[0]; if (c) h = c.items.map(tile).join(''); }
    $('tkGrid').innerHTML = h;
  }
  function cart(){
    $('tkCart').innerHTML = CART.map(function(c, i){ return '<div class="tkr">' + pic(c, 'tkp') + '<div class="tkn">' + (c.own ? '<input class="tki" data-nm="' + i + '" value="' + esc(c.item) + '" placeholder="' + L3('이름 (선택)','Name (optional)','Nombre (opcional)') + '">' : '<b>' + nm(c) + '</b>') + '</div><div class="tkc"><button data-q="-1" data-i="' + i + '">−</button><input inputmode="decimal" data-qv="' + i + '" value="' + esc(c.qty) + '"><button data-q="1" data-i="' + i + '">+</button><button class="u" data-u="' + i + '">' + c.unit + '</button></div></div>'; }).join('');
    var b = $('tkSend'); b.style.display = CART.length ? '' : 'none'; b.disabled = BUSY; b.textContent = BUSY ? '…' : '🚚 ' + L3(CART.length + '개 요청 보내기','Send ' + CART.length + (CART.length > 1 ? ' items' : ' item'),'Enviar ' + CART.length); keep();
  }
  function loadAll(cb){ if (typeof cb === 'function') loadAll.cb = cb; if (loadAll.on) return; loadAll.on = true; fetch('./km-truck-all.json?v=1').then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(function(j){ FULL = j; }, function(){ FULL = []; loadAll.on = false; }).then(function(){ grid(); if (loadAll.cb) loadAll.cb(); }); }
  function add(x){ var f = null; CART.forEach(function(c){ if (c.item === x[0] && c.img === x[2] && !c.own) f = c; }); if (f) f.qty = (+f.qty || 0) + 1; else CART.push({ item:x[0], ko:x[1] || '', img:x[2] || '', qty:1, unit:'EA' }); $('tkFind').value = ''; grid(); cart(); }
  function send(){
    if (BUSY) return; var q = $('tkFind').value.trim(), l = CART[CART.length - 1];
    if (q && BR && FB) { if (l && l.own && !String(l.item || '').trim()) { var pq = parse(q); l.item = pq.item; if (pq.qty) { l.qty = pq.qty; l.unit = pq.unit; } } else CART.push(Object.assign({ ko:'', img:'', own:1 }, parse(q))); $('tkFind').value = ''; grid(); }
    else if (!q && !CART.length) { $('tkFind').focus(); return; } if (!FB) { alert(t('mustLogin')); return; }
    if (!BR) { alert(L3('지점을 먼저 골라 주세요.','Please choose the store first.','Elija la tienda primero.')); return; }
    if (CART.some(function(c){ return !String(c.item || '').trim() && !c.t; })) { cart(); alert(L3('물건 이름을 적어 주세요.','Please type the item name.','Escriba el nombre.')); return; }
    CART.forEach(function(c){ if (!String(c.item || '').trim()) c.item = 'See photo'; });
    if (CART.some(function(c){ return c.qty !== '' && !(+c.qty > 0); })) { alert(L3('수량을 확인해 주세요.','Please check the quantity.','Revise la cantidad.')); return; }
    BUSY = true; cart(); var day = truckDay(), now = Date.now(), u = {}, big = [], sent = CART.slice();
    sent.forEach(function(c, i){ var id = 'd' + now + String(100 + i) + Math.floor(Math.random() * 900 + 100), r = { item:String(c.item).trim().slice(0, 120), qty:+c.qty || 0, unit:c.unit, branch:BR, by:meName(), byBranch:meBranch(), at:now + i }; if (c.ko) r.ko = c.ko; if (c.img) r.img = c.img; if (c.t) { r.t = c.t; r.pc = 1; big.push([id, BIG[c.k] || c.t]); } u[id] = r; });
    FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily/' + day), u).then(function(){
      CART = []; BUSY = false; $('tkFind').value = ''; CAT = ''; keep(); syncBig(); form(); if (boss()) $('tkForm').open = false;
      big.forEach(function(b){ pushPhoto(b[0], b[1], 'order').catch(function(e){ console.warn('[truck photo]', e); }); });
      return KMDelivery.alertOwner('🚚 ' + BR + ' ' + sent.length + ' · ' + sent.map(function(c){ return (c.t ? '📷 ' : '') + c.item + qs(c); }).join(', ').slice(0, 600) + '\n' + dayName(day)).then(alertDone);
    }).catch(function(e){ BUSY = false; cart(); alert('❌ ' + (e.message || e)); });
  }
  function link(x){ return 'dispatch-lasolas.html#tk=' + x.branch.replace(/ /g, '_'); }   // 알림을 누르면 그 지점 목록이 열린다
  function fromHash(){ var m = /[#&]tk=([A-Z_]+)/.exec(location.hash), b = m && brN(m[1]); if (b && SHOPS.indexOf(b) >= 0) { SEL = b; list(); } }
  function answer(d, id, st){
    var x = (ALL[d] || {})[id]; if (!x || BUSY) return; BUSY = true;
    FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily/' + d + '/' + id), st ? Object.assign(base(d, id), { st:st, ansBy:meName(), ansAt:Date.now() }) : { st:null, ansBy:null, ansAt:null, ord:null }).then(function(){
      if (!st) return true;
      return KMDelivery.dm(x.by, (st === 'pick' ? '✅ Done: ' : st === 'none' ? '❌ Not available: ' : '🛒 Please order this for your store: ') + x.item + qs(x) + ' (' + x.branch + ')', 'delivery_answer', link(x));
    }).then(function(ok){ if (!ok) alert(L3('답은 저장됐지만 ' + x.by + ' 님께 알림은 가지 않았습니다.','Saved, but the alert to ' + x.by + ' did not go.','Guardado, pero el aviso a ' + x.by + ' no se envió.')); })
    .catch(function(e){ alert('❌ ' + (e.message || e)); }).then(function(){ BUSY = false; list(); cart(); });
  }
  // 📝 메모: 카드에만 남고 알림은 가지 않는다 (알림이 가는 것은 채팅). 비우면 지워진다
  function memo(d, id){ var x = (ALL[d] || {})[id], old = x && x.memo && x.memo.text || '', tx = x && prompt(x.item + '\n' + L3('메모 (알림은 가지 않습니다)','Memo (no alert is sent)','Nota (sin aviso)'), old); if (!x || tx == null || !FB) return; tx = tx.trim().slice(0, 300); if (tx !== old) patch(d, id, { memo:tx ? { text:tx, by:meName(), at:Date.now() } : null }); }
  function reply(d, id){
    var x = (ALL[d] || {})[id], tx = x && (prompt(x.item + '\n' + L3('답글을 쓰세요','Write a reply','Escriba una respuesta')) || '').trim().slice(0, 500); if (!tx || !FB) return; var me = meName(), now = Date.now(), u = {};
    u = base(d, id); u['rep/m' + now + Math.floor(Math.random() * 900 + 100)] = { by:me, text:tx, at:now };
    FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily/' + d + '/' + id), u).then(function(){ var s = '💬 ' + x.item + ' (' + x.branch + '): ' + tx; return x.by === me ? KMDelivery.alertOwner(s) : KMDelivery.dm(x.by, s, 'delivery_answer', link(x)); })
    .then(function(ok){ if (!ok) alert(L3('답글은 저장됐지만 알림은 가지 않았습니다.','Saved, but the alert did not go.','Guardado, pero el aviso no se envió.')); }).catch(function(e){ alert('❌ ' + (e.message || e)); });
  }
  // 사장님·배송 담당이 지점 칸을 누르면 그 지점 요청은 '봤음'
  function seen(b){ if (!FB || !isDrv()) return; var u = {}, n = Date.now(), me = meName(); showDays(ALL, n).forEach(function(d){ live(ALL[d]).forEach(function(x){ if (x.branch === b && !x.seenBy && x.by !== me) { var f = base(d, x.id); Object.keys(f).forEach(function(k){ u[d + '/' + x.id + '/' + k] = f[k]; }); u[d + '/' + x.id + '/seenBy'] = me; u[d + '/' + x.id + '/seenAt'] = n; } }); });
    if (Object.keys(u).length) FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily'), u).catch(function(e){ console.warn('[truck seen]', e && e.message); }); }
  function patch(d, id, p){ FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily/' + d + '/' + id), Object.assign(base(d, id), p)).catch(function(e){ alert('❌ ' + (e.message || e)); }); }

  // 고치기 창: 이름·수량·단위, 요청 취소. 저장하면 상대(사장님 또는 요청한 사람)에게 한 줄
  var ED = null, box = document.createElement('div'); box.id = 'tkEd'; document.body.appendChild(box);
  function tell(x, s){ return (same(x.by, meName()) ? KMDelivery.alertOwner(s) : KMDelivery.dm(x.by, s, 'delivery_answer', link(x))).then(function(ok){ if (!ok) alert(L3('저장됐지만 알림은 가지 않았습니다.','Saved, but the alert did not go.','Guardado, pero el aviso no se envió.')); }); }
  function edit(d, id){ var x = (ALL[d] || {})[id]; if (!x) return; ED = { d:d, id:id, unit:x.unit || 'EA' };
    box.innerHTML = '<div role="dialog" aria-modal="true"><b>✏️ ' + L3('요청 고치기','Edit request','Editar pedido') + '</b><small>' + esc(x.branch) + ' · ' + esc(x.by) + '</small><input class="tki" id="edN" maxlength="120" value="' + nm(x) + '"><div class="tkc"><button data-eq="-1">−</button><input id="edQ" inputmode="decimal" value="' + (+x.qty > 0 ? esc(x.qty) : '') + '" placeholder="?"><button data-eq="1">+</button><button class="u" data-eu="1">' + esc(ED.unit) + '</button></div><button class="ok" data-es="1">' + L3('저장','Save','Guardar') + '</button><button class="no" data-ex="1">✕ ' + L3('이 요청 취소','Cancel this request','Cancelar este pedido') + '</button><button data-ec="1">' + L3('닫기','Close','Cerrar') + '</button></div>'; box.className = 'on'; }
  function edClose(){ ED = null; box.className = ''; box.innerHTML = ''; }
  function edSave(){ var x = ED && (ALL[ED.d] || {})[ED.id], raw = $('edQ').value.trim().replace(',', '.'), v = { item:$('edN').value, qty:raw, unit:ED && ED.unit }; if (!x || BUSY || !FB) return;
    if (!v.item.trim()) { alert(L3('물건 이름을 적어 주세요.','Please type the item name.','Escriba el nombre.')); return; } if (raw !== '' && !(+raw > 0)) { alert(L3('수량을 확인해 주세요.','Please check the quantity.','Revise la cantidad.')); return; }
    var p = editPatch(x, v, meName(), Date.now()); if (!p) { edClose(); return; } BUSY = true; var y = Object.assign({}, x, p), d = ED.d, id = ED.id, msg = '✏️ Changed (' + x.branch + '): ' + x.item + qs(x) + ' → ' + y.item + qs(y);
    FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily/' + d + '/' + id), Object.assign(base(d, id), p)).then(function(){ edClose(); return tell(y, msg); }).catch(function(e){ alert('❌ ' + (e.message || e)); }).then(function(){ BUSY = false; }); }
  function cancel(d, id){ var x = (ALL[d] || {})[id]; if (!x || BUSY || !FB || !confirm(L3('이 요청을 취소할까요?','Cancel this request?','¿Cancelar este pedido?') + '\n' + x.item + qs(x))) return; BUSY = true;
    FB.update(FB.ref(FB.db, 'dispatch/lasolas/daily/' + d + '/' + id), Object.assign(base(d, id), { del:{ by:meName(), at:Date.now() } })).then(function(){ edClose(); return tell(x, '✕ Cancelled (' + x.branch + '): ' + x.item + qs(x) + (x.st === 'pick' ? ' (was picked up)' : '')); }).catch(function(e){ alert('❌ ' + (e.message || e)); }).then(function(){ BUSY = false; }); }
  box.addEventListener('click', function(e){ if (e.target === box) return edClose(); var b = e.target.closest('button'); if (!b || !ED) return; var h = function(k){ return b.hasAttribute('data-' + k); };
    if (h('eq')) $('edQ').value = Math.max(0, Math.round(((+$('edQ').value.replace(',', '.') || 0) + (+b.getAttribute('data-eq'))) * 100) / 100) || ''; else if (h('eu')) { ED.unit = UN[(UN.indexOf(ED.unit) + 1) % UN.length]; b.textContent = ED.unit; } else if (h('es')) edSave(); else if (h('ex')) cancel(ED.d, ED.id); else edClose(); });
  document.addEventListener('keydown', function(e){ if (ED && e.key === 'Escape') edClose(); });

  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-go],[data-bk],[data-rep],[data-memo],[data-ed],[data-ans],[data-rm],[data-ord],[data-pic],[data-cat],[data-add],[data-q],[data-u]'); if (!b) return; var g = function(k){ return b.getAttribute('data-' + k); }, d = g('d'), id = g('id'), i;
    if (g('go')) { SEL = g('go'); list(); $('tkOv').scrollTop = 0; try { history.pushState({ tk:1 }, ''); } catch(e){} seen(SEL); }
    else if (g('bk')) { if (history.state && history.state.tk) history.back(); else { SEL = ''; list(); } }
    else if (g('rep')) reply(d, id);
    else if (g('memo')) memo(d, id);
    else if (b.hasAttribute('data-ans')) answer(d, id, g('ans'));
    else if (g('ed')) edit(d, id);
    else if (g('rm')) cancel(d, id);
    else if (g('ord')) patch(d, id, { ord:{ by:meName(), at:Date.now() } });
    else if (g('pic')) { var x = (ALL[d] || {})[id], im = b.querySelector('img'); if (x && x.pc) FB.get(FB.ref(FB.db, 'dispatchPhotos/' + id)).then(function(v){ v = v.val() || {}; var a = Object.keys(v).map(function(k){ return v[k]; }); openLightbox(a.length ? a : [x.t]); }, function(){ openLightbox([x.t]); }); else if (im) openLightbox([im.src]); }
    else if (g('cat')) { CAT = CAT === g('cat') ? '' : g('cat'); $('tkFind').value = ''; form(); }
    else if (g('add')) add(JSON.parse(g('add')));
    else if (g('q')) { i = +g('i'); CART[i].qty = Math.round(((+CART[i].qty || 0) + (+g('q'))) * 100) / 100; if (CART[i].qty <= 0) CART.splice(i, 1); grid(); cart(); }
    else if (g('u')) { i = +g('u'); CART[i].unit = UN[(UN.indexOf(CART[i].unit) + 1) % UN.length]; cart(); }
  });
  $('tkFind').addEventListener('input', grid); $('tkFind').addEventListener('focus', loadAll);
  $('tkBr').addEventListener('change', function(){ BR = this.value; });
  $('tkSend').addEventListener('click', send); $('tkGo').addEventListener('click', send); $('tkFind').addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } }); $('tkCam').addEventListener('click', function(){ $('tkFile').click(); });
  $('tkCart').addEventListener('change', function(e){ var q = e.target.getAttribute('data-qv'), n = e.target.getAttribute('data-nm'); if (q != null && CART[q]) CART[q].qty = String(e.target.value).trim() === '' ? '' : +String(e.target.value).replace(',', '.') || 0; if (n != null && CART[n]) CART[n].item = e.target.value; keep(); });
  $('tkFile').addEventListener('change', function(e){ var f = e.target.files && e.target.files[0]; if (!f) return; busy(true, t('compressing')); var k = 'k' + Date.now();
    Promise.all([compress(f, 200, .55), compress(f, 1100, .6)]).then(function(r){ BIG[k] = r[1]; keepBig(k, r[1]); CART.push({ k:k, own:1, item:$('tkFind').value.trim(), t:r[0], img:'', qty:1, unit:'EA' }); $('tkFind').value = ''; busy(false); grid(); cart(); var n = $('tkCart').querySelector('[data-nm="' + (CART.length - 1) + '"]'); if (n) n.focus(); }).catch(function(){ busy(false); alert(L3('사진을 읽지 못했습니다.','Could not read the photo.','No se pudo leer la foto.')); }); e.target.value = ''; });

  window.printTruck = function(){
    var days = showDays(ALL, Date.now()), h = '';
    days.forEach(function(d){ SHOPS.forEach(function(b){ var m = live(ALL[d]).filter(function(x){ return x.branch === b && !x.st; }); if (m.length) h += '<h2>' + b + ' · ' + dayName(d) + '</h2><table>' + m.map(function(x){ return '<tr><td class="c">☐</td><td class="i">' + pic(x, 'im').replace('loading="lazy" ', '').replace('./planogram-std', location.href.replace(/[^/]*$/, '') + 'planogram-std') + '</td><td>' + nm(x) + '</td><td class="q">' + qt(x) + '</td></tr>'; }).join('') + '</table>'; }); });
    if (!h) { alert(L3('인쇄할 요청이 없습니다.','Nothing to print.','Nada para imprimir.')); return; }
    var w = window.open('', '_blank'); if (!w) { alert(t('popupBlock')); return; }
    w.document.write('<meta charset="utf-8"><title>Store Delivery</title><style>body{font-family:Arial,"Malgun Gothic",sans-serif}h2{font-size:17px;margin:14px 0 4px}table{width:100%;border-collapse:collapse}td{border:1px solid #999;padding:4px 7px;font-size:15px;font-weight:700}.c{width:26px;font-size:20px}.i{width:54px}.im{width:48px;height:48px;object-fit:contain}.q{width:90px;text-align:right}tr{page-break-inside:avoid}</style>' + h); w.document.close(); setTimeout(function(){ try { w.print(); } catch(e){} }, 700);
  };
  var OFF = null;
  window.KMTruck.ui = { pic:pic, ok:function(){ return OK; }, all:function(){ return ALL; }, cats:function(){ return CATS; }, full:function(){ return FULL; }, load:loadAll };
  window.addEventListener('popstate', function(){ edClose(); if (SEL) { SEL = ''; list(); } });   // 폰의 뒤로 버튼으로도 닫힌다
  window.truckTalk = function(){ mix(); if (OK) list(); };
  window.truckRender = function(){ form(); list(); };
  window.subscribeTruck = function(){ if (!FB || OFF) return;
    OFF = FB.onValue(FB.query(FB.ref(FB.db, 'dispatch/lasolas/daily'), FB.orderByKey(), FB.limitToLast(8)), function(s){ RAW = s.val() || {}; mix(); OK = true; ERR = false; list(); }, function(e){ console.warn('[truck]', e && e.message); OFF = null; ERR = true; list(); });
    Object.keys(ROOMS).forEach(function(r){ FB.onValue(FB.query(FB.ref(FB.db, 'chat/messages/' + r), FB.orderByKey(), FB.limitToLast(40)), function(s){ ROOMS_NOW[r] = roomPosts(r, s.val()); truckTalk(); }, function(e){ console.warn('[truck room]', r, e && e.message); }); }); };
  fetch('./km-truck-items.json?v=2').then(function(r){ return r.json(); }).then(function(j){ CATS = j; form(); }).catch(function(){ CATS = []; });
  if (boss()) { $('daily').classList.add('drv'); $('daily').parentNode.insertBefore($('secTrip'), $('daily').nextElementSibling);   /* 12/26 사장님: 요청 칸은 지점별 칸 바로 밑, 지도는 그 아래 */ } else $('tkForm').open = true;
  setInterval(function(){ $('tkFor') && form.day !== truckDay() && !document.activeElement.closest('#tkForm') && (form.day = truckDay(), form(), list()); }, 30000);
  window.addEventListener('hashchange', fromHash);
  truckRender(); fromHash(); subscribeTruck();
})();
