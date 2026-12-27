// km-back-button.js — 화면에 뒤로가기 버튼이 없는 앱에 "← 뒤로 · 🏠 홈" 줄을 붙인다.
// 2026-09-19 전무님: "모든 앱에 뒤로가기 만들어줘". 설치된 앱 창(PWA)으로 열면 브라우저
// 뒤로가기가 없어서, 버튼 없는 앱은 창을 닫는 것 말고는 나갈 방법이 없었다.
//
// 떠 있는(fixed) 버튼으로 만들지 않는 이유: 앱마다 화면 아래에 입력칸·버튼 줄이 있어서
// 어디에 띄워도 무언가를 가린다. 그래서 화면 맨 위에 흐름대로 한 줄을 끼워 넣는다.
//
// ← : 같은 사이트에서 왔으면 이전 화면(열린 창이 있으면 back-nav.js 가 그 창부터 닫는다),
//     앱 창으로 바로 열었으면 홈.   🏠 : 홈(hub.html).
// 이미 자체 ← 버튼이 있는 앱에는 이 파일을 넣지 않는다. 넣었더라도 <html data-km-back="own"> 이면 아무것도 안 한다.
(function(){
  if (window.__kmBackButton) return;
  window.__kmBackButton = true;
  // 📱 2026-12-27 아이폰: 작은 입력칸을 누르면 화면이 확대된 채 남는 것 막기 (손가락으로 키우기는 그대로 된다)
  try {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
      var vp = document.querySelector('meta[name=viewport]');
      if (vp && !/maximum-scale/.test(vp.content)) vp.content += ', maximum-scale=1';
    }
  } catch(e){}
  if (document.documentElement.getAttribute('data-km-back') === 'own') return;
  var page = (location.pathname.split('/').pop() || '').toLowerCase();
  if (/^(hub|apps|auth)\.html$/.test(page)) return;            // 홈·로그인 화면 자체

  var lang = 'ko';
  try { lang = localStorage.getItem('kimchi_lang') || localStorage.getItem('tasks.lang') || 'ko'; } catch(e){}
  var L = { ko:['뒤로','홈'], en:['Back','Home'], es:['Atrás','Inicio'] }[lang] || ['뒤로','홈'];

  function goBack(){
    var ref = document.referrer || '';
    var sameSite = ref.indexOf(location.origin) === 0 && ref.split('#')[0] !== location.href.split('#')[0];
    if (history.length > 1 && (sameSite || (history.state && history.state.kmBack))){ history.back(); return; }
    location.href = './hub.html';
  }
  function mount(){
    if (!document.body || document.getElementById('kmBackBar')) return;
    var css = document.createElement('style');
    css.textContent =
      // 📏 2026-12-17 사장님 "화면마다 윗부분이 다 달라 들쭉날쭉, 폰에서 위아래 빈칸" → 모든 화면 맨 윗줄을
      //   첫 화면(tasks.html .topbar)과 같은 규격으로: 흰 바탕 · 높이 50px · 로고와 '🏠 첫 화면'은 가로 한 줄.
      //   폰(≤760px)에서 왼쪽 메뉴(☰)가 있는 화면은 ☰ 가 이 줄 왼쪽에 들어오도록 58px 비우고,
      //   nav-sidebar 가 주던 위쪽 빈칸(60px)은 없앤다 (줄이 두 번 쌓이던 원인).
      '#kmBackBar{display:flex;gap:8px;align-items:center;min-height:50px;box-sizing:border-box;padding:4px 12px;background:#fff;border-bottom:1px solid #e8eceb;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;position:relative;z-index:5}' +
      '#kmBackBar .km-home-wrap{flex-direction:row!important;gap:6px!important;align-items:center}' +
      '@media(max-width:760px){body.km-bb-nav{padding-top:0!important}body.km-bb-nav #kmBackBar{padding-left:60px}' +
      // 📱 2026-12-27 아이폰 앱: 노치·시계 밑으로 들어가지 않게 안전 영역만큼 내린다 (다른 기기는 0)
      '#kmBackBar{padding-top:calc(env(safe-area-inset-top,0px) + 4px);min-height:calc(env(safe-area-inset-top,0px) + 50px)}' +
      // 폰은 자리가 좁다 — '←' 만 남기고, 오른쪽에 떠 있는 KO/EN/ES 는 조금 작게 해서 '🏠 첫 화면' 을 가리지 않게
      '#kmBackBtn .t{display:none}#kmBackBar button#kmBackBtn{padding:5px 11px}' +
      'body.km-bb-nav .km-navlang{transform:scale(.86);transform-origin:right top}}' +
      '#kmBackBar button{display:inline-flex;align-items:center;gap:4px;border:1px solid #d1d5db;background:#fff;color:#1a5c3a;' +
      'border-radius:16px;padding:5px 12px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;line-height:1.2}' +
      '#kmBackBar button:hover{border-color:#1a5c3a}' +
      '#kmBackBar .brand-logo{height:24px;width:auto;max-width:110px;object-fit:contain;display:block;flex-shrink:0}' +
      '@media print{#kmBackBar{display:none!important}}';
    document.head.appendChild(css);
    var bar = document.createElement('div');
    bar.id = 'kmBackBar';
    bar.innerHTML = '<button type="button" id="kmBackBtn" aria-label="' + L[0] + '">← <span class="t">' + L[0] + '</span></button>' +
                    '<img class="brand-logo" id="kmBarLogo" src="./pwa-assets/kimchi-text-logo.png?v=2" alt="KIMCHI MART">';
    document.body.insertBefore(bar, document.body.firstChild);
    // 왼쪽 메뉴(nav-sidebar.js)가 있는 화면 표시 — 폰에서 ☰ 자리와 위쪽 빈칸 처리용
    if (document.querySelector('script[src*="nav-sidebar.js"]')) document.body.classList.add('km-bb-nav');
    // 화면마다 body 안쪽 여백(padding)이 달라 줄이 둥둥 떠 보이던 것 → 그 여백만큼 당겨 화면 맨 위·양옆에 딱 붙인다
    //   (margin 은 건드리지 않는다 — PC 왼쪽 메뉴 200px 자리는 body margin 이라 그대로 둔다)
    try {
      var cs = getComputedStyle(document.body);
      var pt = parseFloat(cs.paddingTop) || 0, pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      if (pt || pl || pr) bar.style.margin = (-pt) + 'px ' + (-pr) + 'px 0 ' + (-pl) + 'px';
      if (pt) bar.style.marginBottom = Math.min(pt, 12) + 'px';
    } catch(_){}
    document.getElementById('kmBackBtn').onclick = goBack;
    // 로고를 눌러 앱 모음으로 가는 일과 그 밑의 '홈으로' 글자는 km-home-logo.js 가 붙인다.
    if (!document.querySelector('script[src*="km-home-logo.js"]')){
      var js = document.createElement('script');
      js.src = './km-home-logo.js?v=8';
      document.head.appendChild(js);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
