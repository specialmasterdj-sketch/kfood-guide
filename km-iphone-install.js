/* 📲 아이폰 바탕화면 설치 안내 — 모든 직원 공용 (2026-12-28 사장님 "아이폰 사용자들이 이런 문제가 많아")
   · 아이폰은 자동 설치가 없고 사파리의 공유 버튼으로만 된다. 사파리로 열었을 때만 보이고, 이미 아이콘으로 연 사람에게는 안 보인다
   · 메뉴 이름은 앱 언어가 아니라 그 아이폰의 언어로 적는다 · 바탕화면 앱은 로그인을 따로 기억하므로 깔고 나서 로그인하는 것이 빠르다
   · 로그인 화면 #iosInstall 에는 접힌 한 줄로, 첫 화면(data-bar)에는 아래 띠로 (✕ 누르면 7일 동안 숨김) */
(function(){
  'use strict';
  var ua = navigator.userAgent || '', me = document.currentScript, HIDE = 'km.install.hide';
  function lang(){ try { return localStorage.getItem('tasks.lang') || localStorage.getItem('kimchi_lang') || 'en'; } catch(e){ return 'en'; } }
  function need(){ return /iPhone/.test(ua) && navigator.standalone !== true; }
  function other(){ return /CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram|Line\//.test(ua); }
  function pick(l){ return function(ko, en, es){ return l === 'ko' ? ko : l === 'es' ? es : en; }; }
  function steps(L3){
    if (other()) return '<p style="margin:8px 0 0">' + L3('이 주소를 <b>Safari</b> 로 열어야 깔 수 있습니다.','Open this page in <b>Safari</b> to add the app.','Abre esta página en <b>Safari</b> para instalar la app.') + '</p>';
    var pl = String(navigator.language || 'en').slice(0, 2), M = pl === 'es' ? ['Agregar a inicio','Editar acciones','Agregar'] : pl === 'ko' ? ['홈 화면에 추가','동작 편집','추가'] : ['Add to Home Screen','Edit Actions','Add'], q = function(i){ return '<b>“' + M[i] + '”</b>'; };
    return '<ol style="margin:8px 0 0;padding-left:22px;line-height:1.7"><li>' +
      L3('화면 맨 아래 가운데 <b>네모+화살표</b> 누르기 (안 보이면 맨 아래 주소를 한 번 누르면 나옵니다)','Tap the <b>square with the arrow</b> at the bottom middle (not there? Tap the web address at the bottom first)','Toca el <b>cuadro con la flecha</b> abajo en el centro (¿no está? Toca primero la dirección de abajo)') + '</li><li>' +
      L3('나온 창을 <b>위로 밀어 올리고</b> ' + q(0),'<b>Swipe the menu up</b> and tap ' + q(0),'<b>Desliza el menú hacia arriba</b> y toca ' + q(0)) + '</li><li>' +
      L3('목록에 없으면 맨 아래 ' + q(1) + ' → ' + q(0) + ' 옆 초록 ＋','Not in the list? Go to the very bottom: ' + q(1) + ' → green ＋ next to ' + q(0),'¿No está? Hasta abajo: ' + q(1) + ' → ＋ verde junto a ' + q(0)) + '</li><li>' +
      L3('오른쪽 위 ' + q(2),'Tap ' + q(2) + ' at the top right','Toca ' + q(2) + ' arriba a la derecha') + '</li><li>' +
      L3('새 <b>Kimchi Mart</b> 아이콘으로 열어서 로그인','Open the new <b>Kimchi Mart</b> icon and sign in there','Abre el icono nuevo <b>Kimchi Mart</b> y entra ahí') + '</li></ol>';
  }
  function render(){
    var L3 = pick(lang()), box = document.getElementById('iosInstall'); if (!need()) return;
    if (box) { var d = box.querySelector('details'), open = d ? d.open : false;
      box.innerHTML = '<details' + (open ? ' open' : '') + ' style="text-align:left;background:#e8f5e9;border:1.5px solid #1a5c3a;border-radius:12px;padding:12px 14px;margin:0 0 14px;color:#14432b;font-size:.92em"><summary style="font-weight:800;cursor:pointer">📲 ' + L3('아이폰: 먼저 앱을 바탕화면에 까세요','iPhone: first add the app to your home screen','iPhone: primero pon la app en tu pantalla de inicio') + '</summary>' + steps(L3) + '</details>'; }
    if (me && me.hasAttribute('data-bar')) bar(L3);
  }
  function bar(L3){
    var t = 0; try { t = +localStorage.getItem(HIDE) || 0; } catch(e){} var old = document.getElementById('kmInstallBar'); if (Date.now() - t < 7 * 864e5) { if (old) old.remove(); return; }
    var b = old || document.createElement('div'); b.id = 'kmInstallBar';
    b.style.cssText = 'position:fixed;left:10px;right:10px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:800;background:#14432b;color:#fff;border-radius:14px;padding:12px 44px 12px 14px;font:14px/1.5 -apple-system,sans-serif;box-shadow:0 6px 22px rgba(0,0,0,.3)';
    b.innerHTML = '<details><summary style="font-weight:800;cursor:pointer">📲 ' + L3('앱을 바탕화면에 깔기','Add the app to your home screen','Pon la app en tu pantalla de inicio') + '</summary>' + steps(L3) + '</details><button type="button" aria-label="Close" style="position:absolute;right:4px;top:2px;border:0;background:none;color:#fff;font-size:20px;padding:10px 12px">✕</button>';
    b.querySelector('button').onclick = function(){ try { localStorage.setItem(HIDE, String(Date.now())); } catch(e){} b.remove(); }; if (!old) document.body.appendChild(b);
  }
  window.KMInstall = { need:need, steps:steps, render:render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
