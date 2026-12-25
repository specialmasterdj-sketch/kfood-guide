/* 플래노그램 데이터 읽기 — 로그인한 직원만 (2026-12-24 사장님: 플래노그램은 내부 직원 교육·매뉴얼용)
   KMPData('SNACKS', '?v=…') → Promise(내용)
   1) Firebase catalog/planogramStd/filesV (이름 → 버전) : 승인된 직원만 읽힘. 이게 읽혀야만 아래로 간다
   2) 같은 버전이 이 기기에 있으면 그대로 (통신량 절약), 없으면 catalog/planogramStd/files/<이름>
   3) 아직 옮기지 않았거나 읽기 실패 → 예전 파일 planogram-std/data/<이름>.json (파일을 지운 뒤에는 실패로 끝남)
   데이터 올리기: planogram-upload.html (사장님·임원) */
(function(){
  'use strict';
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
  async function secure(name){
    var v = ((await vers()) || {})[name]; if (!v) return null;
    var key = './__pdata/' + name + '?v=' + encodeURIComponent(v), box = null, hit = null;
    try { box = await caches.open(BOX); hit = await box.match(key); } catch(e){}
    if (hit) return hit.json();
    var o = await get('files/' + name); if (!o || o.v !== v || typeof o.s !== 'string') throw new Error(name + ' version');
    var j = JSON.parse(o.s);
    if (box) try { (await box.keys()).forEach(function(q){ if (q.url.indexOf('/__pdata/' + name + '?') > 0) box.delete(q); }); await box.put(key, new Response(o.s, {headers: {'Content-Type': 'application/json'}})); } catch(e){}
    return j;
  }
  window.KMPData = async function(name, dv){
    try { var j = await secure(name); if (j) { window.KMPData.from[name] = 'secure'; return j; } } catch(e){ console.warn('[planogram data]', name, e.message); }
    var r = await fetch('./planogram-std/data/' + name + '.json' + (dv || '')); if (!r.ok) throw new Error(r.status + ' ' + name);
    window.KMPData.from[name] = 'file'; return r.json();
  };
  window.KMPData.from = {};
})();
