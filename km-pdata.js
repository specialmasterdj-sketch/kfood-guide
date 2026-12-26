/* 플래노그램 데이터 읽기 — 로그인한 직원만 (2026-12-24 사장님: 플래노그램은 내부 직원 교육·매뉴얼용)
   KMPData('SNACKS', '?v=…') → Promise(내용)
   1) Firebase catalog/planogramStd/filesV (이름 → 버전) : 승인된 직원만 읽힘. 이게 읽혀야만 아래로 간다
   2) 같은 버전이 이 기기에 있으면 그대로 (통신량 절약), 없으면 catalog/planogramStd/files/<이름>
   3) 아직 옮기지 않았거나 읽기 실패 → 예전 파일 planogram-std/data/<이름>.json (파일을 지운 뒤에는 실패로 끝남)
   데이터 올리기: planogram-upload.html (사장님·임원)
   2026-12-25 사장님 "무조건 보안이 생명이야": 판매량·원가·매입가 파일도 같은 곳에 둔다. 아래 STAFF 목록의 주소를 fetch 하면
   공개 파일 대신 직원 전용 저장소에서 읽어 준다 (화면 코드는 그대로). 로그인이 안 되면 401, 못 읽으면 503 — 공개 파일로 넘어가지 않는다. */
(function(){
  'use strict';
  var HERE = (document.currentScript || {}).src || location.href, BASE = new URL('./', HERE).href;
  var ROOT = 'https://kimchi-mart-order-default-rtdb.firebaseio.com/catalog/planogramStd/', BOX = 'km-pdata-v1', VERS = null;
  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  async function token(){                         // fb-auth-fetch.js 는 늦게 뜨는 모듈이라 준비될 때까지 기다린다
    for (var i = 0; i < 60; i++) { if (window.__getAuthToken) { var t = await window.__getAuthToken(); if (t) return t; } await sleep(150); }
    return null;
  }
  async function get(path){
    if (!(await token())) throw new Error('no sign-in');
    var r = await fetch(ROOT + path + '.json', {cache: 'no-store'}); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json();
  }
  function vers(){ if (!VERS) { VERS = Promise.race([get('filesV'), sleep(12000).then(function(){ throw new Error('slow'); })]); VERS.catch(function(){ VERS = null; }); } return VERS; }
  async function text(name){                   // 저장된 글 그대로 (JSON)
    var v = ((await vers()) || {})[name]; if (!v) return null;
    var key = BASE + '__pdata/' + name + '?v=' + encodeURIComponent(v), box = null, hit = null;
    try { box = await caches.open(BOX); hit = await box.match(key); } catch(e){}
    if (hit) return hit.text();
    var o = await get('files/' + name); if (!o || o.v !== v || typeof o.s !== 'string') throw new Error(name + ' version');
    JSON.parse(o.s);
    if (box) try { (await box.keys()).forEach(function(q){ if (q.url.indexOf('/__pdata/' + name + '?') > 0) box.delete(q); }); await box.put(key, new Response(o.s, {headers: {'Content-Type': 'application/json'}})); } catch(e){}
    return o.s;
  }
  async function secure(name){ var s = await text(name); return s ? JSON.parse(s) : null; }
  window.KMPData = async function(name, dv){
    try { var j = await secure(name); if (j) { window.KMPData.from[name] = 'secure'; return j; } } catch(e){ console.warn('[planogram data]', name, e.message); }
    var r = await fetch('./planogram-std/data/' + name + '.json' + (dv || '')); if (!r.ok) throw new Error(r.status + ' ' + name);
    window.KMPData.from[name] = 'file'; return r.json();
  };
  window.KMPData.from = {};
  // ── 직원 전용 파일 목록 (경로 → 저장 이름: '/' 를 '-' 로) ──
  var STAFF = /^(?:(?:top500|top1000|box3000|slow9500)\/(?:CORAL_SPRINGS|HOLLYWOOD|LASOLAS|MIAMI|PEMBROKE_PINES)|top500\/shelf\/\w+|top1000\/alcohol|stock-check\/sku-master|expiry-vendor-map|(?:produce|meat|seafood)-stock\/data\/[\w-]+)$/;
  function staffName(input){
    var u; try { u = new URL(typeof input === 'string' ? input : (input && input.url) || String(input), location.href); } catch(e){ return ''; }
    u = u.origin + u.pathname; if (u.indexOf(BASE) !== 0 || !/\.json$/.test(u)) return '';
    u = u.slice(BASE.length, -5); return STAFF.test(u) ? u.replace(/\//g, '-') : '';
  }
  var plain = window.fetch;
  window.fetch = function(input, init){
    var n = staffName(input); if (!n) return plain.apply(this, arguments);
    var out = function(body, st){ return new Response(body, {status: st, headers: {'Content-Type': 'application/json'}}); };
    return text(n).then(function(j){ if (!j) throw new Error(n + ' 없음'); window.KMPData.from[n] = 'secure'; return out(j, 200); })
      .catch(function(e){ console.warn('[staff data]', n, e.message); var no = /no sign-in| 40[13]$/.test(e.message); if (no) try { window.dispatchEvent(new CustomEvent('km-staff-denied', {detail: n})); } catch(x){} return out(JSON.stringify({error: e.message}), no ? 401 : 503); });
  };
})();
