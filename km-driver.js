/* 🚚 배송 전담 기사 첫 화면 (2026-12-28 사장님 "앱에 로그인하면서 위치를 켜고 업무를 다 볼 수 있어야 해")
   · 전담 기사(KMDelivery.DRIVER)에게만 맨 위에 큰 칸 하나: 위치 켜기 → 출발 → 다음 매장·길 안내
   · 출발 전 위치는 이 폰 안에서만 쓴다(저장·공개 안 함). 라스올라스에 있다가 400m 벗어나면 출발로 자동 기록
   · 로그인하면 tasks.html 이 이 화면으로 보낸다 */
(function(){
  'use strict';
  var K = window.KMDelivery, box = document.getElementById('drvCard'), RKEY = 'km.driver.ready', NKEY = 'km.driver.near', BKEY = 'km.driver.blocked', W = null, NOTE = '', HTML = '', SEEN = null, ASK = 0;
  if (!K || !box) return;
  function get(k){ try { return localStorage.getItem(k) || ''; } catch(e){ return ''; } }
  function set(k, v){ try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch(e){} }
  function mine(){ return myCar() || CARS.filter(function(c){ return !c.driver && !c.name; })[0] || null; }
  function state(){ var c = mine(), p = c && K.plan(c, Date.now()); return { c:c, p:p, run:!!(p && p.started && !p.done && c.driver && c.driver.by === meName()), done:!!(p && p.done && isMine(c)) }; }
  function go(){ var c = mine(); if (c) truckGps(true, c.id); else truckJoin(); }
  function unwatch(){ if (W != null) { navigator.geolocation.clearWatch(W); W = null; } }
  function watch(){
    if (W != null || !navigator.geolocation) return;
    W = navigator.geolocation.watchPosition(function(g){ seen(g); step({ lat:g.coords.latitude, lng:g.coords.longitude }, g.coords.accuracy); draw(); }, function(e){
      if (e.code === 1) { set(RKEY, ''); unwatch(); set(BKEY, '1'); } draw(); }, { enableHighAccuracy:true, maximumAge:15000, timeout:30000 });
  }
  // 아이폰은 한 번 막으면 다시 묻지 않는다 → 푸는 순서를 그대로 보여 준다 (화면을 다시 열어도 남는다)
  function blocked(){ return get(BKEY) ? L3('위치가 막혀 있습니다.\n1. 아이폰 설정 → 개인정보 보호 및 보안 → 위치 서비스 켜기\n2. 같은 화면에서 Safari 웹사이트 → 앱을 사용하는 동안\n3. 돌아와서 위의 버튼 누르기 → 허용','Location is blocked.\n1. iPhone Settings → Privacy & Security → Location Services → On\n2. Same screen: Safari Websites → While Using the App\n3. Come back, tap the button above → Allow','La ubicación está bloqueada.\n1. Ajustes del iPhone → Privacidad y seguridad → Localización → Activar\n2. En la misma pantalla: Sitios web de Safari → Al usar la app\n3. Vuelve aquí, toca el botón de arriba → Permitir') : ''; }
  // 📲 아이폰은 자동 설치가 없다. 사파리로 열었을 때만 순서를 보여 준다
  function install(){ var ua = navigator.userAgent || ''; if (!/iPhone|iPad/.test(ua) || navigator.standalone === true) return '';
    if (/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram/.test(ua)) return '<div class="ins"><b>📲 ' + L3('바탕화면에 넣으려면 Safari 로 이 주소를 여세요','To add the app, open this page in Safari','Para instalar la app, abre esta página en Safari') + '</b></div>';
    return '<div class="ins"><b>📲 ' + L3('바탕화면에 넣기','Put the app on your home screen','Pon la app en tu pantalla de inicio') + '</b><ol><li>' + L3('화면 맨 아래 가운데 네모+화살표(⬆️) 누르기','Tap the square with the arrow (⬆️) at the bottom of Safari','Toca el cuadro con la flecha (⬆️) abajo en Safari') + '</li><li>' + L3('나온 목록을 <b>위로 밀어</b> 내려가서 「홈 화면에 추가」','<b>Scroll down</b> the list and tap "Add to Home Screen"','<b>Baja</b> en la lista y toca "Agregar a inicio"') + '</li><li>' + L3('오른쪽 위 「추가」','Tap "Add" at the top right','Toca "Agregar" arriba a la derecha') + '</li><li>' + L3('새 아이콘으로 열고 한 번 더 로그인','Open it from the new icon and sign in one more time','Ábrela desde el icono nuevo y entra una vez más') + '</li></ol></div>'; }
  // 📍 누르면 폰이 준 실제 위치를 받아서 '확인됨 · 어디 근처 · 몇 시' 로 보여 준다 (2026-12-28 사장님 "누르면 위치가 확인되어야 해")
  function seen(g){ NOTE = ''; ASK = 0; set(BKEY, ''); SEEN = { lat:g.coords.latitude, lng:g.coords.longitude, at:Date.now() }; }
  function check(){ ASK = Date.now(); navigator.geolocation.getCurrentPosition(function(g){ seen(g); step(SEEN, g.coords.accuracy); draw(); }, function(e){ ASK = 0;
      if (e.code === 1) { set(BKEY, '1'); set(RKEY, ''); try { localStorage.removeItem('km.truck.gps'); } catch(x){} unwatch(); }
      else NOTE = L3('위치를 아직 못 찾았습니다. 하늘이 보이는 곳에서 다시 눌러 주세요.','Could not find your location yet. Move to open sky and tap again.','Todavía no encuentro tu ubicación. Sal a cielo abierto y toca otra vez.'); draw(); }, { enableHighAccuracy:true, maximumAge:0, timeout:20000 }); }
  function where(){ var b = null, n = 0; if (!SEEN || Date.now() - SEEN.at > 180000) return ''; Object.keys(K.PLACES).forEach(function(k){ if (k === 'BACK') return; var d = K.km(SEEN, K.PLACES[k]) * .6214; if (!b || d < n) { b = k; n = d; } });
    var p = b === 'OUT' ? 'LAS OLAS' : stopNm(b); return '✅ ' + L3('위치 확인됨','Location confirmed','Ubicación confirmada') + ' · ' + clock(SEEN.at) + '<br>📍 ' + (n < .15 ? esc(p) : n.toFixed(1) + L3('마일 · ',' mi from ',' mi de ') + esc(p)); }
  function wait(){ return '<b>⏳ ' + L3('위치 확인 중… 「허용」을 눌러 주세요','Checking your location… tap Allow','Buscando tu ubicación… toca Permitir') + '</b>'; }
  function step(at, acc){ var s = state(), day = K.dayKey(Date.now()), d = K.km(at, K.PLACES.OUT); if (!TRIP_DAY || !FB || s.run || s.done || acc > 100) return;
    if (d < .25) set(NKEY, day); else if (d > .4 && get(NKEY) === day) { set(NKEY, ''); go(); } }
  function draw(){
    if (!K.isDriver()) { if (HTML) { HTML = ''; box.innerHTML = ''; } unwatch(); return; }
    try { sessionStorage.setItem('km.driver.home', '1'); } catch(e){}
    var s = state(), on = get('km.truck.gps') === '1', h, nx = s.run && s.p.stops.filter(function(x){ return !x.arrived; })[0];
    if (s.run || s.done) unwatch(); else if (get(RKEY)) watch();
    if (s.done) h = '<b>🎉 ' + L3('오늘 배송 끝','All stops done today','Entregas de hoy terminadas') + '</b>';
    else if (s.run) h = (ASK ? wait() : on && !get(BKEY) ? (where() ? '<b>' + where() + '</b>' : '<b>🟢 ' + L3('위치 켜짐','Location is on','Ubicación encendida') + '</b><button data-dv="on">📍 ' + L3('내 위치 확인','Check my location','Confirmar mi ubicación') + '</button>') : '<button data-dv="go">📍 ' + L3('위치 켜기','Turn on my location','Encender mi ubicación') + '</button>') +
      (nx ? '<p>' + L3('다음: ','Next: ','Siguiente: ') + '<b>' + esc(stopNm(nx.id)) + '</b>' + (nx.eta && !nx.lost ? ' · ' + clock(nx.eta) : '') + '</p><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + K.PLACES[nx.id].lat + ',' + K.PLACES[nx.id].lng + '">🧭 ' + L3('길 안내','Directions','Cómo llegar') + '</a>' : '');
    else if (ASK) h = wait();
    else if (!get(RKEY)) h = '<button data-dv="on">📍 ' + L3('위치 켜기','Turn on my location','Encender mi ubicación') + '</button><p>' + L3('배송하는 동안 매장들이 차 위치를 봅니다.','Stores can see your truck while you deliver.','Las tiendas ven tu camión mientras entregas.') + '</p>';
    else h = '<b>' + (where() || '🟢 ' + L3('위치 켜짐','Location is on','Ubicación encendida')) + '</b><p>' + L3('아직 출발 전','Not left yet','Aún no sales') + '</p><button data-dv="go">▶ ' + L3('라스올라스 출발','Leave Las Olas','Salir de Las Olas') + '</button>';
    var er = NOTE || (s.run && on ? '' : blocked()); if (er) h += '<p class="er">⚠️ ' + esc(er) + '</p>';
    if (!s.run) h += install();
    h = '<div class="dv"><h2>🚚 ' + esc(meName()) + '</h2>' + h + '</div>';
    if (h !== HTML) { HTML = h; box.innerHTML = h; }
  }
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-dv]'); if (!b) return;
    if (!navigator.geolocation) { NOTE = L3('이 기기는 위치를 쓸 수 없습니다.','Location is not available on this device.','Ubicación no disponible.'); draw(); return; }
    NOTE = ''; set(RKEY, '1'); check(); if (b.getAttribute('data-dv') !== 'on' && Date.now() - (go.at || 0) > 3000) { go.at = Date.now(); go(); setTimeout(draw, 300); } draw(); });
  var old = window.drawTruckMap; window.drawTruckMap = function(){ if (old) old(); draw(); };
  setInterval(draw, 5000); draw();
  window.KMDriver = { step:step, draw:draw, seen:function(g){ if (K.isDriver()) { seen(g); draw(); } } };
})();
