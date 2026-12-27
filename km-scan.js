/* 📷 바코드 연속 스캔 창 (2026-12-22 사장님 "바코드 스캔 기능이 있으면 벨라에서의 정보가 쉽게 들어 갈텐데")
   KMScan.open({ onCode:fn(code), title }) · KMScan.card(html) · KMScan.close()
   · 기기에 BarcodeDetector 가 있으면(안드로이드) 그것, 없으면(아이폰) ZXing. 창을 닫지 않고 계속 찍는다. 같은 바코드는 다른 것을 찍기 전까지 한 번만 */
(function(){
  'use strict';
  var S = { on:false }, O = null, $ = function(i){ return document.getElementById(i); };
  function ok(s){ for (var t = 0, i = 0; i < s.length; i++) t += +s.charAt(s.length - 1 - i) * (i % 2 ? 3 : 1); return t % 10 === 0; }
  function clean(v){ v = String(v || '').replace(/\s+/g, ''); return /^\d{4,14}$/.test(v) && (v.length !== 14 || ok(v)) ? v : ''; }
  function beep(){ try { navigator.vibrate && navigator.vibrate(70); } catch(e){} try { var A = S.ac = S.ac || new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain(); o.frequency.value = 1100; g.gain.value = .12; o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + .09); } catch(e){} }
  function hit(raw){ var v = clean(raw); if (!S.on || !v || v === S.last) return; S.last = v; beep(); O.onCode(v); }
  function dom(){ var m = $('scanOv'); if (m) return m; m = document.createElement('div'); m.id = 'scanOv';
    m.innerHTML = '<div class="sc-h"><b id="scanT"></b><button type="button" id="scanL" class="hidden">🔦</button><button type="button" id="scanX">✕</button></div><div class="sc-v"><video id="scanV" autoplay playsinline muted></video><i></i></div><div id="scanS"></div><div id="scanC"></div>'; document.body.appendChild(m);
    $('scanX').onclick = close; $('scanL').onclick = function(){ var t = S.stream && S.stream.getVideoTracks()[0]; S.torch = !S.torch; if (t) t.applyConstraints({ advanced:[{ torch:S.torch }] }).catch(function(){}); }; return m; }
  function say(s){ $('scanS').textContent = s; }
  function stop(){ S.on = false; S.run = 0; try { S.stream && S.stream.getTracks().forEach(function(t){ t.stop(); }); } catch(e){} S.stream = null; var m = $('scanOv'); if (m) { m.style.display = 'none'; $('scanC').innerHTML = ''; } var f = O && O.onClose; O = null; if (f) f(); }
  function close(){ if (!S.on) return; if ((history.state || {}).sc) history.back(); else stop(); }
  function zx(){ return window.ZXing ? Promise.resolve() : new Promise(function(a, b){ var s = document.createElement('script'); s.src = 'https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js'; s.onload = a; s.onerror = b; document.head.appendChild(s); }); }
  function cam(){ var g = navigator.mediaDevices && navigator.mediaDevices.getUserMedia; if (!g) return Promise.reject(new Error('no camera')); return navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:'environment' }, width:{ ideal:1920 }, height:{ ideal:1080 } } }); }
  function open(o){
    if (S.on) return; O = o; S.on = true; S.last = ''; S.torch = false; var run = S.run = Date.now(), m = dom(), v = $('scanV'); m.style.display = 'flex'; $('scanT').textContent = o.title || ''; $('scanC').innerHTML = ''; $('scanL').classList.add('hidden'); say(L3('카메라 여는 중…','Opening camera…','Abriendo cámara…'));
    try { history.pushState(Object.assign({}, history.state, { sc:1 }), ''); } catch(e){}
    var live = function(){ return S.on && S.run === run; }, ready = function(){ say(L3('바코드를 네모 안에 맞춰 주세요','Point at the barcode','Apunte al código')); };
    cam().then(function(st){ if (!live()) { st.getTracks().forEach(function(t){ t.stop(); }); return; } S.stream = st; v.srcObject = st; var tk = st.getVideoTracks()[0], c = tk && tk.getCapabilities ? tk.getCapabilities() : {}; if (c.torch) $('scanL').classList.remove('hidden'); if (c.focusMode && c.focusMode.indexOf('continuous') >= 0) tk.applyConstraints({ advanced:[{ focusMode:'continuous' }] }).catch(function(){});
      return Promise.resolve(v.play()).then(function(){ if (!live()) return;
        if ('BarcodeDetector' in window) { var d; try { d = new BarcodeDetector({ formats:['ean_13','ean_8','upc_a','upc_e','code_128','itf'] }); } catch(e) { d = new BarcodeDetector(); } ready(); (function tick(){ if (!live()) return; d.detect(v).then(function(a){ if (a && a.length && live()) hit(a[0].rawValue); }, function(){}).then(function(){ setTimeout(tick, 180); }); })(); return; }
        return zx().then(function(){ if (!live()) return; var Z = window.ZXing, h = new Map(), B = Z.BarcodeFormat; h.set(Z.DecodeHintType.POSSIBLE_FORMATS, [B.EAN_13, B.EAN_8, B.UPC_A, B.UPC_E, B.CODE_128, B.ITF]); h.set(Z.DecodeHintType.TRY_HARDER, true); var R = new Z.MultiFormatReader(), cv = document.createElement('canvas'), n = 0; ready();
          // ZXing 의 영상 읽기는 이미 재생 중인 영상이면 시작하지 않는다 → 화면을 직접 떠서 읽는다 (가운데 띠 / 전체를 번갈아)
          (function tick(){ if (!live()) return; var W = v.videoWidth, H = v.videoHeight; if (W) { var band = n++ % 3 !== 2, sh = band ? H * .4 : H, k = Math.min(1, (band ? 1280 : 900) / W); cv.width = Math.round(W * k); cv.height = Math.round(sh * k); cv.getContext('2d', { willReadFrequently:true }).drawImage(v, 0, (H - sh) / 2, W, sh, 0, 0, cv.width, cv.height); try { var r = R.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv))), h); if (r) hit(r.getText()); } catch(e){} } setTimeout(tick, 120); })(); }); }); })
      .catch(function(e){ console.warn('[scan]', e && e.message); if (live() && O.onFail) { var f = O.onFail; close(); f(e); return; } if (live()) say(L3('카메라를 열 수 없습니다. 카메라 허용을 확인하시거나, 창을 닫고 이름 칸에 바코드 숫자를 적어 주세요.','Cannot open the camera. Allow the camera, or close this and type the barcode number.','No se pudo abrir la cámara. Permita la cámara o escriba el número.')); });
  }
  window.addEventListener('popstate', function(){ if (S.on && !(history.state || {}).sc) stop(); });
  document.addEventListener('visibilitychange', function(){ if (document.hidden) close(); });
  window.KMScan = { open:open, close:close, card:function(h){ if (S.on) $('scanC').innerHTML = h; }, on:function(){ return S.on; }, again:function(){ S.last = ''; }, hit:hit, clean:clean };
})();
