/* 🗺 배송 차 실시간 지도 (2026-12-22 사장님: "지금 내가 어디고 어디로 가는 중인지 실시간으로 지도 상에서")
   · 배송하는 사람 폰에서 이름을 넣고 출발하면(또는 [내 위치 켜기]) 위치가 켜지고, 그 폰은 배송 중에 이 화면을 열 때마다 자동으로 켜진다
   · 저장 dispatch/lasolas/trip/{날짜}/pos = { lat, lng, at, by } — 마지막 위치 하나만. 끄거나 복귀하면 지운다
   · 매장 200m 안 = 도착, 400m 벗어남 = 출발 을 자동으로 기록. 브라우저라서 화면이 켜져 있을 때만 움직인다 */
(function(){
  'use strict';
  var W = null, LAST = null, LOCK = null, ALLV = false, STEP = 0, ERR = '';
  var KEY = 'km.truck.gps', $ = function(i){ return document.getElementById(i); };
  function on(){ try { return localStorage.getItem(KEY) === '1'; } catch(e){ return false; } }
  function plan(){ return KMDelivery.plan(TRIP, Date.now()); }
  function active(){ var p = plan(); return on() && TRIP.driver && TRIP.driver.by === meName() && p.started && !p.done; }
  function sync(){ if (active() && FB) start(); else stop(); }
  function start(){
    if (W != null || !navigator.geolocation) return;
    W = navigator.geolocation.watchPosition(got, function(e){ ERR = e.code === 1 ? L3('위치 권한이 꺼져 있습니다. 폰 설정에서 이 앱의 위치를 허용해 주세요.','Location is blocked. Please allow it in phone settings.','Ubicación bloqueada. Permítala en ajustes.') : L3('위치를 찾는 중입니다','Finding location','Buscando ubicación'); if (e.code === 1) { localStorage.removeItem(KEY); stop(); } draw(); }, { enableHighAccuracy:true, maximumAge:10000, timeout:30000 });
    lock();
  }
  function stop(){ if (W != null) { navigator.geolocation.clearWatch(W); W = null; } if (LOCK) { try { LOCK.release(); } catch(e){} LOCK = null; } }
  function lock(){ if (W != null && navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function(l){ LOCK = l; }, function(){}); }
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') { sync(); lock(); } });
  function got(g){
    ERR = ''; var c = g.coords, me = { lat:+c.latitude.toFixed(5), lng:+c.longitude.toFixed(5) }, now = Date.now(); if (!active()) { stop(); return; } if (c.accuracy > 300) return;
    var a = c.accuracy <= 100 && now - STEP > 15000 ? KMDelivery.autoStep(TRIP, me, now) : null, u = {};
    if (a) { STEP = now; u[a.kind + '/' + a.stop] = { at:now, by:meName(), gps:true }; u.late = null; }
    if (!a && LAST && now - LAST.at < 60000 && (now - LAST.at < 15000 || KMDelivery.km(LAST, me) < .08)) return;
    LAST = { lat:me.lat, lng:me.lng, at:now, by:meName() }; u.pos = a && a.stop === 'BACK' ? null : LAST;
    FB.update(tripPath(), u).catch(function(e){ console.warn('[truck gps]', e && e.message); });
  }
  window.truckGps = function(v){
    if (v && !navigator.geolocation) { alert(L3('이 기기는 위치를 쓸 수 없습니다.','Location is not available on this device.','Ubicación no disponible.')); return; }
    try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch(e){}
    if (v && FB && !(TRIP.driver && TRIP.driver.by === meName())) { FB.update(tripPath(), { driver:{ name:meName(), by:meName(), at:Date.now() } }).catch(function(e){ alert('❌ ' + (e.message || e)); }); }
    if (!v) { stop(); LAST = null; if (FB) FB.update(tripPath(), { pos:null }).catch(function(){}); } sync(); draw();
  };
  window.truckGpsOn = function(){ try { localStorage.setItem(KEY, '1'); } catch(e){} };
  function px(p, z){ var n = 256 * Math.pow(2, z), s = Math.sin(p.lat * Math.PI / 180); return { x:(p.lng + 180) / 360 * n, y:(.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n }; }
  function draw(){
    var el = $('truckMap'); if (!el || !$('secTrip').open) return;
    var p = plan(), drv = isDrv(), S = KMDelivery.PLACES, pos = TRIP.pos && !p.done ? TRIP.pos : null, nx = p.stops.filter(function(s){ return !s.arrived; })[0], to = p.started && nx ? S[nx.id] : null;
    var w = Math.max(240, el.clientWidth), h = 300, all = [S.HOLLYWOOD, S.PEMBROKE_PINES, S.CORAL_SPRINGS, S.BACK], fit = pos && to && !ALLV ? [pos, to] : pos ? all.concat([pos]) : all, z, a, b;
    for (z = 15; z > 8; z--) { var q = fit.map(function(f){ return px(f, z); }), X = q.map(function(f){ return f.x; }), Y = q.map(function(f){ return f.y; }); a = { x:Math.min.apply(0, X), y:Math.min.apply(0, Y) }; b = { x:Math.max.apply(0, X), y:Math.max.apply(0, Y) }; if (b.x - a.x < w - 110 && b.y - a.y < h - 90) break; }
    var ox = (a.x + b.x) / 2 - w / 2, oy = (a.y + b.y) / 2 - h / 2 - 8, t = '', x, y;
    for (x = Math.floor(ox / 256); x * 256 < ox + w; x++) for (y = Math.floor(oy / 256); y * 256 < oy + h; y++) t += '<img alt="" src="https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png" style="left:' + Math.round(x * 256 - ox) + 'px;top:' + Math.round(y * 256 - oy) + 'px">';
    var at = function(f){ var r = px(f, z); return { x:Math.round(r.x - ox), y:Math.round(r.y - oy) }; }, ln = '';
    if (pos && to) { var A = at(pos), B = at(to); ln = '<svg width="' + w + '" height="' + h + '"><line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" stroke="#ea580c" stroke-width="5" stroke-dasharray="3 10" stroke-linecap="round"/></svg>'; }
    var pin = ['HOLLYWOOD','PEMBROKE_PINES','CORAL_SPRINGS','BACK'].map(function(k){ var r = at(S[k]), go = to && nx.id === k; return '<b class="pin' + (go ? ' go' : '') + '" style="left:' + r.x + 'px;top:' + r.y + 'px">' + esc(k === 'BACK' ? stopNm('OUT') : stopNm(k)) + '</b>'; }).join('');
    var car = ''; if (pos) { var c = at(pos); car = '<span class="car" style="left:' + c.x + 'px;top:' + c.y + 'px">🚚</span>'; }
    var ago = pos ? Math.floor((Date.now() - pos.at) / 60000) : 0;
    var msg = ERR ? '⚠️ ' + ERR : pos ? (ago < 2 ? '🟢 ' + L3('실시간','live','en vivo') : '🟠 ' + L3(ago + '분 전 위치', ago + ' min ago', 'hace ' + ago + ' min')) + (to ? ' · ' + stopNm(nx.id) + L3('(으)로 가는 중',' next',' próxima') : '') : p.started && !p.done ? L3('아직 위치가 켜지지 않았습니다','Location is not on yet','Ubicación apagada') : L3('출발하면 차 위치가 보입니다','The truck shows here after it leaves','El camión aparece al salir');
    el.innerHTML = '<div class="tm-map" data-mapall="1" style="height:' + h + 'px">' + t + ln + pin + car + '<i>© OpenStreetMap</i></div><div class="tm-bar"><span>' + msg + '</span>' +
      (drv && p.started && !p.done ? (on() && TRIP.driver && TRIP.driver.by === meName() ? '<button onclick="truckGps(false)">' + L3('위치 끄기','Turn off','Apagar') + '</button>' : '<button class="onb" onclick="truckGps(true)">📍 ' + L3('내 위치 켜기','Share my location','Compartir ubicación') + '</button>') : '') +
      (drv && to ? '<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + to.lat + ',' + to.lng + '">🧭 ' + L3('길 안내','Directions','Ruta') + '</a>' : '') + '</div>';
  }
  document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('[data-mapall]')) { ALLV = !ALLV; draw(); } });
  $('secTrip').addEventListener('toggle', draw); window.addEventListener('resize', draw);
  window.drawTruckMap = function(){ sync(); draw(); }; drawTruckMap();
})();
