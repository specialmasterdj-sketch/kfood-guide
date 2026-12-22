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
  window.KMTruck = { count:count, withTalk:withTalk, nextTruck:nextTruck, showDays:showDays, live:live, toOrder:toOrder, roomPosts:roomPosts, ROOMS:ROOMS, SHOPS:SHOPS };
  if (typeof document === 'undefined' || !document.getElementById('truckBoxes')) return;

  var RAW = {}, ALL = {}, OK = false, ERR = false, CATS = null, FULL = null, CAT = '', CART = [], BIG = {}, BUSY = false, BR = '', SEL = '';
  try { CART = JSON.parse(localStorage.getItem('truck.cart') || '[]') || []; } catch(e){}
  var $ = function(i){ return document.getElementById(i); };
  function keep(){ try { localStorage.setItem('truck.cart', JSON.stringify(CART)); } catch(e){} }
  function dayName(d){ return new Date(d + 'T12:00:00Z').toLocaleDateString(LANG === 'ko' ? 'ko-KR' : LANG === 'es' ? 'es-US' : 'en-US', { weekday:'short', month:'short', day:'numeric', timeZone:'UTC' }); }
  function pic(x, c){ var u = /^[0-9a-f]{16,}$/i.test(x.img || '') ? './planogram-std/img/' + x.img + '.jpg' : /^https:\/\/firebasestorage\.googleapis\.com\//.test(x.u || '') ? esc(x.u) : /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.t || '') ? x.t : ''; if (/^e:/.test(x.img || '')) return '<span class="' + c + ' np">' + esc(x.img.slice(2)) + '</span>'; return u ? '<img class="' + c + '" loading="lazy" src="' + u + '" alt="">' : '<span class="' + c + ' np">📦</span>'; }
  function boss(){ var m = {}; try { m = JSON.parse(localStorage.getItem('chat.me')) || {}; } catch(e){} return isDrv() && brN(m.branch) !== 'LAS OLAS'; }   // 라스올라스 관리자는 요청 칸이 먼저
  function truckDay(){ return nextTruck(Date.now(), !!((TRIP || {}).arrive || {}).BACK); }
  function nm(x){ return esc((LANG === 'ko' && x.ko) || x.item); }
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
  function row(x, d, drv, me){
    var s = x.st === 'pick' ? ['p', '✅ ' + L3('픽업','Picked up','Recogido')] : x.st === 'none' ? ['n', '❌ ' + L3('없음','Not available','No hay')] : x.st === 'order' ? ['o', '🛒 ' + L3('오더 필요','Need to order','Hay que pedir')] : null;
    var a = ' data-d="' + d + '" data-id="' + esc(x.id) + '"', rb = '<button class="r" data-rep="1"' + a + '>💬</button>';
    return '<div class="tkr ' + (s ? s[0] : '') + '"><span data-pic="1"' + a + '>' + pic(x, 'tkp') + '</span><div class="tkn"><b>' + nm(x) + '</b><small>' + esc(x.by) + ' · ' + fmtTime(x.at) + (x.rm ? ' · ' + esc(ROOMS[x.rm] || '') : '') + (x.seenBy && !x.st ? ' · 👀 ' + esc(x.seenBy) + L3(' 확인',' saw it',' lo vio') : '') + '</small></div><b class="tkq">' + qt(x) + '</b>' +
      Object.keys(x.rep || {}).sort().map(function(k){ var r = x.rep[k]; return '<div class="tkm"><small>' + esc(r.by) + ' · ' + fmtTime(r.at) + '</small><br>' + esc(r.text) + '</div>'; }).join('') +
      (s ? '<div class="tka"><span class="tks ' + s[0] + '">' + s[1] + '</span>' + rb + (drv ? '<button class="r" data-ans=""' + a + '>↩</button>' : '') + '</div>'
         : drv ? '<div class="tka"><button class="p" data-ans="pick"' + a + '>✅ ' + L3('픽업','Picked up','Recogido') + '</button><button class="n" data-ans="none"' + a + '>❌ ' + L3('없음','None','No hay') + '</button><button class="o" data-ans="order"' + a + '>🛒 ' + L3('오더 필요','Need order','Pedir') + '</button>' + rb + (x.chat ? '<button class="r" data-rm="1"' + a + '>✕</button>' : '') + '</div>'
         : x.by === me ? '<div class="tka"><button data-rm="1"' + a + '>✕ ' + L3('취소','Cancel','Cancelar') + '</button>' + rb + '</div>' : '') + '</div>';
  }
  function list(){
    var drv = isDrv(), me = meName(), days = showDays(ALL, Date.now()), cur = KMDelivery.dayKey(Date.now()), h = '';
    if (SEL) { days.forEach(function(d){ var m = pickDay(ALL, d, SEL, cur); if (!m.length) return;
        h += '<div class="tkd">🚚 ' + (d === cur ? L3('오늘 차','Today\'s truck','Camión de hoy') : d > cur ? L3('다음 차','Next truck','Próximo camión') : L3('답 안 한 지난 요청','Still not answered','Sin respuesta')) + ' · ' + dayName(d) + '</div>' + m.map(function(x){ return row(x, d, drv, me); }).join(''); });
      if (!h) h = '<div class="empty">' + (ERR ? '⚠️ ' + L3('요청을 불러오지 못했습니다. 화면을 새로 열어 주세요.','Could not load the requests. Please reopen this page.','No se pudieron cargar los pedidos. Abra de nuevo.') : !OK ? '⏳' : L3('아직 들어온 요청이 없습니다','No requests yet','Aún no hay pedidos')) + '</div>';
      var c = count(ALL, SEL, Date.now()); $('tkOvT').innerHTML = esc(SEL) + '<small>' + (c.n ? L3('요청 ' + c.n + '개', c.n + ' requests', c.n + ' pedidos') + (c.wait ? ' · ' + L3('답할 것 ' + c.wait, c.wait + ' to answer', c.wait + ' sin resp.') : ' · ✓') : '') + '</small>'; }
    $('truckList').innerHTML = h; $('tkOv').style.display = SEL ? 'block' : 'none'; document.body.style.overflow = SEL || $('invOv').style.display === 'block' ? 'hidden' : '';
    var od = toOrder(ALL); $('truckOrder').innerHTML = !od.length ? '' : secHtml('order', '🛒 ' + L3('오더 필요','Need to order','Hay que pedir') + ' (' + od.length + ')', od.map(function(x){ return '<div class="tkr">' + pic(x, 'tkp') + '<div class="tkn"><b>' + nm(x) + '</b><small>' + esc(x.branch) + ' · ' + dayName(x.day) + '</small></div><b class="tkq">' + qt(x) + '</b>' + (drv ? '<div class="tka"><button class="p" data-ord="1" data-d="' + x.day + '" data-id="' + esc(x.id) + '">✅ ' + L3('오더했음','Ordered','Pedido hecho') + '</button></div>' : '') + '</div>'; }).join(''));
    boxes(); if (window.calDraw) calDraw();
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
      CART = []; BUSY = false; $('tkFind').value = ''; CAT = ''; form(); if (boss()) $('tkForm').open = false;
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
      return KMDelivery.dm(x.by, (st === 'pick' ? '✅ Picked up: ' : st === 'none' ? '❌ Not available: ' : '🛒 Need to order: ') + x.item + qs(x) + ' (' + x.branch + ')', 'delivery_answer', link(x));
    }).then(function(ok){ if (!ok) alert(L3('답은 저장됐지만 ' + x.by + ' 님께 알림은 가지 않았습니다.','Saved, but the alert to ' + x.by + ' did not go.','Guardado, pero el aviso a ' + x.by + ' no se envió.')); })
    .catch(function(e){ alert('❌ ' + (e.message || e)); }).then(function(){ BUSY = false; list(); cart(); });
  }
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

  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-go],[data-bk],[data-rep],[data-ans],[data-rm],[data-ord],[data-pic],[data-cat],[data-add],[data-q],[data-u]'); if (!b) return; var g = function(k){ return b.getAttribute('data-' + k); }, d = g('d'), id = g('id'), i;
    if (g('go')) { SEL = g('go'); list(); $('tkOv').scrollTop = 0; try { history.pushState({ tk:1 }, ''); } catch(e){} seen(SEL); }
    else if (g('bk')) { if (history.state && history.state.tk) history.back(); else { SEL = ''; list(); } }
    else if (g('rep')) reply(d, id);
    else if (b.hasAttribute('data-ans')) answer(d, id, g('ans'));
    else if (g('rm')) { if (confirm(L3('이 요청을 지울까요?','Cancel this request?','¿Cancelar este pedido?'))) patch(d, id, { del:{ by:meName(), at:Date.now() } }); }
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
    Promise.all([compress(f, 200, .55), compress(f, 1100, .6)]).then(function(r){ BIG[k] = r[1]; CART.push({ k:k, own:1, item:$('tkFind').value.trim(), t:r[0], img:'', qty:1, unit:'EA' }); $('tkFind').value = ''; busy(false); grid(); cart(); var n = $('tkCart').querySelector('[data-nm="' + (CART.length - 1) + '"]'); if (n) n.focus(); }).catch(function(){ busy(false); alert(L3('사진을 읽지 못했습니다.','Could not read the photo.','No se pudo leer la foto.')); }); e.target.value = ''; });

  window.printTruck = function(){
    var days = showDays(ALL, Date.now()), h = '';
    days.forEach(function(d){ SHOPS.forEach(function(b){ var m = live(ALL[d]).filter(function(x){ return x.branch === b && !x.st; }); if (m.length) h += '<h2>' + b + ' · ' + dayName(d) + '</h2><table>' + m.map(function(x){ return '<tr><td class="c">☐</td><td class="i">' + pic(x, 'im').replace('loading="lazy" ', '').replace('./planogram-std', location.href.replace(/[^/]*$/, '') + 'planogram-std') + '</td><td>' + nm(x) + '</td><td class="q">' + qt(x) + '</td></tr>'; }).join('') + '</table>'; }); });
    if (!h) { alert(L3('인쇄할 요청이 없습니다.','Nothing to print.','Nada para imprimir.')); return; }
    var w = window.open('', '_blank'); if (!w) { alert(t('popupBlock')); return; }
    w.document.write('<meta charset="utf-8"><title>Store Delivery</title><style>body{font-family:Arial,"Malgun Gothic",sans-serif}h2{font-size:17px;margin:14px 0 4px}table{width:100%;border-collapse:collapse}td{border:1px solid #999;padding:4px 7px;font-size:15px;font-weight:700}.c{width:26px;font-size:20px}.i{width:54px}.im{width:48px;height:48px;object-fit:contain}.q{width:90px;text-align:right}tr{page-break-inside:avoid}</style>' + h); w.document.close(); setTimeout(function(){ try { w.print(); } catch(e){} }, 700);
  };
  var OFF = null;
  window.KMTruck.ui = { pic:pic, ok:function(){ return OK; }, all:function(){ return ALL; }, cats:function(){ return CATS; }, full:function(){ return FULL; }, load:loadAll };
  window.addEventListener('popstate', function(){ if (SEL) { SEL = ''; list(); } });   // 폰의 뒤로 버튼으로도 닫힌다
  window.truckTalk = function(){ mix(); if (OK) list(); };
  window.truckRender = function(){ form(); list(); };
  window.subscribeTruck = function(){ if (!FB || OFF) return;
    OFF = FB.onValue(FB.query(FB.ref(FB.db, 'dispatch/lasolas/daily'), FB.orderByKey(), FB.limitToLast(8)), function(s){ RAW = s.val() || {}; mix(); OK = true; ERR = false; list(); }, function(e){ console.warn('[truck]', e && e.message); OFF = null; ERR = true; list(); });
    Object.keys(ROOMS).forEach(function(r){ FB.onValue(FB.query(FB.ref(FB.db, 'chat/messages/' + r), FB.orderByKey(), FB.limitToLast(40)), function(s){ ROOMS_NOW[r] = roomPosts(r, s.val()); truckTalk(); }, function(e){ console.warn('[truck room]', r, e && e.message); }); }); };
  fetch('./km-truck-items.json?v=2').then(function(r){ return r.json(); }).then(function(j){ CATS = j; form(); }).catch(function(){ CATS = []; });
  if (boss()) { $('daily').classList.add('drv'); $('daily').parentNode.insertBefore($('secTrip'), $('daily')); } else $('tkForm').open = true;
  setInterval(function(){ $('tkFor') && form.day !== truckDay() && !document.activeElement.closest('#tkForm') && (form.day = truckDay(), form(), list()); }, 30000);
  window.addEventListener('hashchange', fromHash);
  truckRender(); fromHash(); subscribeTruck();
})();
