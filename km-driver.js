/* 🚚 배송 전담 기사 첫 화면 (2026-12-28 사장님 "앱에 로그인하면서 위치를 켜고 업무를 다 볼 수 있어야 해")
   · 전담 기사(KMDelivery.DRIVER)에게만 맨 위에 큰 칸 하나: 위치 켜기 → 출발 → 다음 매장·길 안내
   · 출발 전 위치는 이 폰 안에서만 쓴다(저장·공개 안 함). 라스올라스에 있다가 400m 벗어나면 출발로 자동 기록
   · 로그인하면 tasks.html 이 이 화면으로 보낸다 */
(function(){
  'use strict';
  var K = window.KMDelivery, box = document.getElementById('drvCard'), RKEY = 'km.driver.ready', NKEY = 'km.driver.near', W = null, NOTE = '', HTML = '';
  if (!K || !box) return;
  function get(k){ try { return localStorage.getItem(k) || ''; } catch(e){ return ''; } }
  function set(k, v){ try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch(e){} }
  function mine(){ return myCar() || CARS.filter(function(c){ return !c.driver && !c.name; })[0] || null; }
  function state(){ var c = mine(), p = c && K.plan(c, Date.now()); return { c:c, p:p, run:!!(p && p.started && !p.done && c.driver && c.driver.by === meName()), done:!!(p && p.done && isMine(c)) }; }
  function go(){ var c = mine(); if (c) truckGps(true, c.id); else truckJoin(); }
  function unwatch(){ if (W != null) { navigator.geolocation.clearWatch(W); W = null; } }
  function watch(){
    if (W != null || !navigator.geolocation) return;
    W = navigator.geolocation.watchPosition(function(g){ NOTE = ''; step({ lat:g.coords.latitude, lng:g.coords.longitude }, g.coords.accuracy); draw(); }, function(e){
      if (e.code === 1) { set(RKEY, ''); unwatch(); NOTE = L3('위치가 막혀 있습니다. 폰 설정에서 이 앱의 위치를 허용해 주세요.','Location is blocked. Allow it in your phone settings.','La ubicación está bloqueada. Permítela en los ajustes del teléfono.'); } draw(); }, { enableHighAccuracy:true, maximumAge:15000, timeout:30000 });
  }
  function step(at, acc){ var s = state(), day = K.dayKey(Date.now()), d = K.km(at, K.PLACES.OUT); if (!TRIP_DAY || !FB || s.run || s.done || acc > 100) return;
    if (d < .25) set(NKEY, day); else if (d > .4 && get(NKEY) === day) { set(NKEY, ''); go(); } }
  function draw(){
    if (!K.isDriver()) { if (HTML) { HTML = ''; box.innerHTML = ''; } unwatch(); return; }
    try { sessionStorage.setItem('km.driver.home', '1'); } catch(e){}
    var s = state(), on = get('km.truck.gps') === '1', h, nx = s.run && s.p.stops.filter(function(x){ return !x.arrived; })[0];
    if (s.run || s.done) unwatch(); else if (get(RKEY)) watch();
    if (s.done) h = '<b>🎉 ' + L3('오늘 배송 끝','All stops done today','Entregas de hoy terminadas') + '</b>';
    else if (s.run) h = (on ? '<b>🟢 ' + L3('위치 켜짐','Location is on','Ubicación encendida') + '</b>' : '<button data-dv="go">📍 ' + L3('위치 켜기','Turn on my location','Encender mi ubicación') + '</button>') +
      (nx ? '<p>' + L3('다음: ','Next: ','Siguiente: ') + '<b>' + esc(stopNm(nx.id)) + '</b>' + (nx.eta && !nx.lost ? ' · ' + clock(nx.eta) : '') + '</p><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + K.PLACES[nx.id].lat + ',' + K.PLACES[nx.id].lng + '">🧭 ' + L3('길 안내','Directions','Cómo llegar') + '</a>' : '');
    else if (!get(RKEY)) h = '<button data-dv="on">📍 ' + L3('위치 켜기','Turn on my location','Encender mi ubicación') + '</button><p>' + L3('배송하는 동안 매장들이 차 위치를 봅니다.','Stores can see your truck while you deliver.','Las tiendas ven tu camión mientras entregas.') + '</p>';
    else h = '<b>🟢 ' + L3('위치 켜짐 · 출발 전','Location is on · not left yet','Ubicación encendida · aún no sales') + '</b><button data-dv="go">▶ ' + L3('라스올라스 출발','Leave Las Olas','Salir de Las Olas') + '</button>';
    if (NOTE) h += '<p class="er">⚠️ ' + esc(NOTE) + '</p>';
    h = '<div class="dv"><h2>🚚 ' + esc(meName()) + '</h2>' + h + '</div>';
    if (h !== HTML) { HTML = h; box.innerHTML = h; }
  }
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-dv]'); if (!b) return;
    if (!navigator.geolocation) { NOTE = L3('이 기기는 위치를 쓸 수 없습니다.','Location is not available on this device.','Ubicación no disponible.'); draw(); return; }
    if (b.getAttribute('data-dv') === 'on') { NOTE = ''; set(RKEY, '1'); draw(); } else if (Date.now() - (go.at || 0) > 3000) { go.at = Date.now(); set(RKEY, '1'); go(); setTimeout(draw, 300); } });
  var old = window.drawTruckMap; window.drawTruckMap = function(){ if (old) old(); draw(); };
  setInterval(draw, 5000); draw();
  window.KMDriver = { step:step, draw:draw };
})();
