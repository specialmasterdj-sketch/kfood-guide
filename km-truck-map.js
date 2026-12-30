/* 🗺 배송 차 실시간 지도 (2026-12-22 사장님: "지금 내가 어디고 어디로 가는 중인지 실시간으로 지도 상에서")
   · 배송하는 사람 폰에서 이름을 넣고 출발하면(또는 [내 위치 켜기]) 위치가 켜지고, 그 폰은 배송 중에 이 화면을 열 때마다 자동으로 켜진다
   · 저장 dispatch/lasolas/trip/{날짜}/pos = { lat, lng, at, by } — 마지막 위치 하나만. 끄거나 복귀하면 지운다
   · 매장 200m 안 = 도착, 400m 벗어남 = 출발 을 자동으로 기록. 브라우저라서 화면이 켜져 있을 때만 움직인다 */
(function(){
  'use strict';
  var W = null, LAST = null, LOCK = null, ALLV = true, STEP = 0, BASE = null, ERR = '', DV = {}, DVD = '', DVO = null;
  var KEY = 'km.truck.gps', $ = function(i){ return document.getElementById(i); };
  function on(){ try { return localStorage.getItem(KEY) === '1'; } catch(e){ return false; } }
  // 이 폰이 위치를 보내는 차 (화면에서 다른 차를 보고 있어도 위치는 내 차에만 저장)
  function active(){ var c = on() && myCar(); if (!c || !c.driver || c.driver.by !== meName()) return null; var p = KMDelivery.plan(c, Date.now()); return p.started && !p.done ? c : null; }
  function sync(){ if (active() && FB) start(); else stop(); }
  function start(){
    if (W != null || !navigator.geolocation) return;
    W = navigator.geolocation.watchPosition(got, function(e){ ERR = e.code === 1 ? L3('위치 권한이 꺼져 있습니다. 폰 설정에서 이 앱의 위치를 허용해 주세요.','Location is blocked. Please allow it in phone settings.','Ubicación bloqueada. Permítala en ajustes.') : L3('위치를 찾는 중입니다','Finding location','Buscando ubicación'); if (e.code === 1) { localStorage.removeItem(KEY); try { localStorage.setItem('km.driver.blocked', '1'); } catch(x){} stop(); } draw(); }, { enableHighAccuracy:true, maximumAge:2000, timeout:30000 });
    lock();
  }
  function stop(){ if (W != null) { navigator.geolocation.clearWatch(W); W = null; } if (LOCK) { try { LOCK.release(); } catch(e){} LOCK = null; } }
  function lock(){ if (W != null && navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function(l){ LOCK = l; }, function(){}); }
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') { sync(); lock(); } });
  function got(g){
    ERR = ''; try { localStorage.removeItem('km.driver.blocked'); } catch(x){} if (window.KMDriver) KMDriver.seen(g); var c = g.coords, me = { lat:+c.latitude.toFixed(5), lng:+c.longitude.toFixed(5) }, now = Date.now(), my = active(); if (!my) { stop(); return; } if (c.accuracy > 300) return;
    var a = c.accuracy <= 100 && now - STEP > 15000 ? KMDelivery.autoStep(my, me, now) : null, u = {};
    if (a) { STEP = now; u[a.kind + '/' + a.stop] = { at:now, by:meName(), gps:true }; u.late = null; }
    if (LAST && LAST.car !== my.id) LAST = null;
    // 🧭 가는 방향에 맞춰 동선 자동 조정. 매장에 도착·출발할 때마다 기준 자리를 새로 잡는다
    var leg = my.id + Object.keys(my.leave || {}).length + '/' + Object.keys(my.arrive || {}).length + KMDelivery.routeOf(my).join();
    if (!BASE || BASE.leg !== leg) BASE = { leg:leg, lat:me.lat, lng:me.lng };
    var fix = KMDelivery.isDriver(), fx = fix && !a && c.accuracy <= 100 && now - STEP > 15000 ? KMDelivery.fixedStep(my, me, now, !(c.speed > 7), meName()) : null;
    if (fx) { STEP = now; Object.assign(u, fx); u.late = null; LAST = null; }
    var nr = !fix && !a && c.accuracy <= 100 ? KMDelivery.autoRoute(my, BASE, me, CARS, now, !(c.speed > 7)) : null;
    if (nr) { u.route = nr; u.late = null; LAST = null; BASE = null; }
    if (!a && LAST && now - LAST.at < 60000 && (now - LAST.at < 15000 || KMDelivery.km(LAST, me) < .08)) return;
    u.pos = a && a.stop === 'BACK' ? null : { lat:me.lat, lng:me.lng, at:now, by:meName() }; LAST = { lat:me.lat, lng:me.lng, at:now, car:my.id };
    FB.update(carPath(my.id), u).catch(function(e){ console.warn('[truck gps]', e && e.message); });
  }
  window.truckGps = function(v, id){
    var was = active(), car = CARS.filter(function(c){ return c.id === id; })[0] || was || TRIP;
    if (v && !navigator.geolocation) { alert(L3('이 기기는 위치를 쓸 수 없습니다.','Location is not available on this device.','Ubicación no disponible.')); return; }
    try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch(e){}
    if (v) setMyCar(car.id);
    if (v && FB) { var t = Date.now(), nu = { driver:{ name:meName(), by:meName(), at:t } };
      if (!(car.leave || {}).OUT) nu['leave/OUT'] = { at:t, by:meName() };   // 위치를 켜면 곧 출발
      if (car.route) nu.route = car.route; CAR = car.id;
      FB.update(carPath(car.id), nu).catch(function(e){ alert('❌ ' + (e.message || e)); }); }
    if (!v) { stop(); LAST = null; if (FB && was) FB.update(carPath(was.id), { pos:null }).catch(function(){}); } sync(); draw();
  };
  // 이미 다른 차가 배송 중일 때: 위치만 켜면 내 차가 새로 생긴다
  window.truckJoin = function(){ if (!FB || Date.now() - (truckJoin.at || 0) < 5000) return; truckJoin.at = Date.now(); var id = 'c' + Date.now(); CARS.push({ id:id, name:meName(), route:KMDelivery.freeRoute(CARS, Date.now()) }); truckGps(true, id); };
  window.truckGpsOn = function(){ try { localStorage.setItem(KEY, '1'); } catch(e){} };
  // 🚚 전담 기사가 위치를 켜 둔 동안의 현재 위치와 지나온 길 (km-driver.js 가 저장). 출발 전·복귀 뒤에도 보인다
  function live(){ var d = KMDelivery.dayKey(Date.now()); if (!FB || DVD === d) return; if (DVO) DVO(); DVD = d; DV = {};
    DVO = FB.onValue(FB.ref(FB.db, 'dispatch/lasolas/driver/' + d), function(s){ DV = s.val() || {}; if (DV.pos && !live.shown) { live.shown = 1; $('secTrip').open = true; } draw(); }, function(e){ DVD = ''; DVO = null; console.warn('[driver live]', e && e.message); }); }
  function his(c){ return !!(DV.pos && c.driver && KMDelivery.norm(c.driver.name || '') === KMDelivery.norm(DV.pos.by)); }
  function trail(){ return Object.keys(DV.track || {}).sort().map(function(k){ var p = String(DV.track[k]).split(','); return { at:+k, lat:+p[0], lng:+p[1] }; }).filter(function(p){ return p.lat && p.lng; }); }
  function px(p, z){ var n = 256 * Math.pow(2, z), s = Math.sin(p.lat * Math.PI / 180); return { x:(p.lng + 180) / 360 * n, y:(.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n }; }
  // 지도 위에는 도착 예정 시간만 (2026-12-27 사장님 "시간이 이상해. 예상 도착 시간만 필요해": 남은 시간 21:29 가 시각처럼 보였다)
  function when(k, V, now){
    var best = null, ar = 0, sk = false; V.forEach(function(v){ if (!v.p.started) return; v.p.stops.forEach(function(s){ if (s.id !== k) return; if (s.skip) sk = true; else if (s.arrived) ar = Math.max(ar, s.arrived); else if (s.eta && (!best || s.eta < best.s.eta)) best = { s:s, v:v }; }); });
    if (!best) return ar ? '<small>✅</small>' : sk ? '<small>' + L3('기록 없음','no record','sin registro') + '</small>' : '';
    if (best.s.lost) return '<small>' + L3('위치 꺼짐','location off','sin ubicación') + '</small>';
    return '<em>' + clock(best.s.eta) + '</em>';
  }
  function draw(){
    var el = $('truckMap'); if (!el || !$('secTrip').open) return;
    var drv = isDrv(), S = KMDelivery.PLACES, mine = active(), now = Date.now(), many = CARS.length > 1;
    // 차마다: 위치·다음 매장. 지도에는 배송 중인 차가 모두 함께 나온다
    var V = CARS.map(function(c){ var p = KMDelivery.plan(c, now), n = p.stops.filter(function(s){ return !s.arrived; })[0]; return { c:c, p:p, col:carCol(c), nx:n, pos:p.started && !p.done ? (his(c) && (!c.pos || DV.pos.at > c.pos.at) ? DV.pos : c.pos || null) : null, to:p.started && n ? S[n.id] : null }; });
    var w = Math.max(240, el.clientWidth), h = 340, all = [S.HOLLYWOOD, S.PEMBROKE_PINES, S.CORAL_SPRINGS, S.BACK], near = [], fit, z, a, b, tz, ts;
    V.forEach(function(v){ if (v.pos) { near.push(v.pos); if (v.to) near.push(v.to); } });
    var solo = DV.pos && !V.some(function(v){ return v.pos === DV.pos; }) && !V.some(function(v){ return v.pos && his(v.c); }) ? DV.pos : null, T = trail(); if (solo) near.push(solo);
    fit = near.length && !ALLV ? near : all.concat(near);
    for (z = 15; z > 8; z -= .1) { var q = fit.map(function(f){ return px(f, z); }), X = q.map(function(f){ return f.x; }), Y = q.map(function(f){ return f.y; }); a = { x:Math.min.apply(0, X), y:Math.min.apply(0, Y) }; b = { x:Math.max.apply(0, X), y:Math.max.apply(0, Y) }; if (b.x - a.x < w - 120 && b.y - a.y < h - 90) break; }
    tz = Math.round(z); ts = 256 * Math.pow(2, z - tz);   // 매장이 모두 꽉 차게: 지도 조각을 조금 늘이거나 줄여 쓴다
    var ox = (a.x + b.x) / 2 - w / 2, oy = (a.y + b.y) / 2 - h / 2, t = '', x, y;
    for (x = Math.floor(ox / ts); x * ts < ox + w; x++) for (y = Math.floor(oy / ts); y * ts < oy + h; y++) t += '<img alt="" src="https://tile.openstreetmap.org/' + tz + '/' + x + '/' + y + '.png" style="left:' + Math.floor(x * ts - ox) + 'px;top:' + Math.floor(y * ts - oy) + 'px;width:' + Math.ceil(ts + 1) + 'px;height:' + Math.ceil(ts + 1) + 'px">';
    var at = function(f){ var r = px(f, z); return { x:Math.round(r.x - ox), y:Math.round(r.y - oy) }; }, ln = '', car = '', put = [];
    // 지나온 길: 이어서 받은 곳은 실선, 화면이 꺼져 있던 사이는 점선
    T.forEach(function(p, i){ if (!i) return; var q = T[i - 1], A = at(q), B = at(p), gap = p.at - q.at > 180000 && KMDelivery.km(q, p) > .5; ln += '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" stroke="#1565c0" stroke-opacity="' + (gap ? '.45' : '.85') + '" stroke-width="5" stroke-linecap="round"' + (gap ? ' stroke-dasharray="1 9"' : '') + '/>'; });
    if (solo) { var so = at(solo); put.push(so); car += '<span class="car" style="left:' + so.x + 'px;top:' + so.y + 'px;border-color:#1565c0">🚚</span>'; }
    V.forEach(function(v){ if (!v.pos) return; var A = at(v.pos), B = v.to && at(v.to);
      put.forEach(function(o){ if (Math.abs(o.x - A.x) < 50 && Math.abs(o.y - A.y) < 60) A.x = o.x + (o.x + 110 > w ? -54 : 54); }); put.push(A);   // 두 대가 가까이 있으면 옆으로 비켜 둘 다 보이게
      if (B) ln += '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" stroke="' + v.col + '" stroke-width="5" stroke-dasharray="3 10" stroke-linecap="round"/>';
      car += '<span class="car" style="left:' + A.x + 'px;top:' + A.y + 'px;border-color:' + v.col + '">🚚</span>' + (many ? '<b class="carnm" style="left:' + A.x + 'px;top:' + (A.y - 45) + 'px;background:' + v.col + '">' + esc(carNm(v.c)) + '</b>' : ''); });
    if (ln) ln = '<svg width="' + w + '" height="' + h + '">' + ln + '</svg>';
    var pin = ['HOLLYWOOD','PEMBROKE_PINES','CORAL_SPRINGS','BACK'].map(function(k){ var r = at(S[k]), g = V.filter(function(v){ return v.to && v.nx.id === k; })[0];
      put.forEach(function(o){ if (Math.abs(o.x - r.x) < 70 && Math.abs(o.y - r.y) < 46) r.y = o.y + (r.y < o.y || o.y + 70 > h ? -48 : 48); });   // 차가 매장 이름과 시간을 가리지 않게
      return '<b class="pin' + (g ? ' go' : '') + '" style="left:' + r.x + 'px;top:' + r.y + 'px' + (g ? ';background:' + g.col + ';border-color:' + g.col : '') + '">' + esc(k === 'BACK' ? stopNm('OUT') : stopNm(k)) + when(k, V, now) + '</b>'; }).join('');
    var bars = V.map(function(v){
      var c = v.c, p = v.p, me = mine && mine.id === c.id, ago = v.pos ? Math.floor((now - v.pos.at) / 60000) : 0, run = p.started && !p.done;
      var msg = ERR && isMine(c) ? '⚠️ ' + ERR : v.pos ? (ago < 2 ? '🟢 ' + L3('실시간','live','en vivo') : '🟠 ' + L3(ago + '분 전 위치', ago + ' min ago', 'hace ' + ago + ' min')) + (v.to ? ' · ' + stopNm(v.nx.id) + L3('(으)로 가는 중',' next',' próxima') : '') : run ? L3('아직 위치가 켜지지 않았습니다','Location is not on yet','Ubicación apagada') : p.done ? L3('배송 끝','done','listo') : L3('출발하면 차 위치가 보입니다','The truck shows here after it leaves','El camión aparece al salir');
      // 다른 사람이 위치를 보내고 있는 차, 내가 다른 차를 모는 중이면 [내 위치 켜기]를 숨긴다
      var share = drv && !p.done && !me && !mine && !(c.driver && !isMine(c));
      return '<div class="tm-bar"><span>' + (many ? '<b style="color:' + v.col + '">' + esc(carNm(c)) + '</b> ' : '') + msg + '</span>' +
        (me ? '<button onclick="truckGps(false)">' + L3('위치 끄기','Turn off','Apagar') + '</button>' : share ? '<button class="onb" onclick="truckGps(true,\'' + esc(c.id) + '\')">📍 ' + (run ? L3('내 위치 켜기','Share my location','Compartir ubicación') : L3('내가 운전 · 위치 켜기','I drive · location on','Yo manejo · ubicación')) + '</button>' : '') +
        (drv && v.to && (!many || me || !mine) ? '<a ' + KMDelivery.nav(v.to) + '>🧭 ' + L3('길 안내','Directions','Ruta') + '</a>' : '') + '</div>'; }).join('');
    if (solo) { var sa = Math.floor((now - solo.at) / 60000); bars = '<div class="tm-bar"><span><b>' + esc(solo.by) + '</b> ' + (sa < 2 ? '🟢 ' + L3('실시간','live','en vivo') : '🟠 ' + L3(sa + '분 전 위치', sa + ' min ago', 'hace ' + sa + ' min')) + '</span></div>' + bars; }
    if (KMDelivery.canDrive() && !mine && CARS.length && V.every(function(v){ return v.p.done || (v.c.driver && !isMine(v.c)); }) && V.some(function(v){ return !v.p.done; })) bars += '<div class="tm-bar"><button class="onb" style="flex:1" onclick="truckJoin()">➕🚚 ' + L3('나도 다른 차로 배송 중 · 내 위치 켜기','I am driving another truck · location on','Manejo otro camión · ubicación') + '</button></div>';
    el.innerHTML = '<div class="tm-map" data-mapall="1" style="height:' + h + 'px">' + t + ln + pin + car + '<i>© OpenStreetMap</i></div>' + bars;
  }
  document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('[data-mapall]')) { ALLV = !ALLV; draw(); } });
  $('secTrip').addEventListener('toggle', draw); window.addEventListener('resize', draw);
  window.drawTruckMap = function(){ live(); sync(); draw(); }; drawTruckMap();
})();
