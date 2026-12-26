/* 직원 전용 화면 띄우기 (2026-12-25 사장님 "무조건 보안이 생명이야")
   매입 단가·크레딧·원가 숫자는 이 공개 폴더에 두지 않는다. 로그인한 직원 저장소(catalog/planogramStd/files/<이름>)에서 읽은 뒤에만 화면 코드를 돌린다.
   <script type="text/plain" id="app">…화면 코드… const DATA=__SD.DATA …</script>  다음 줄에  <script>kmStaffPage('vendor-price-data')</script>
   새 숫자 올리기: 자료 파일(<이름>.json)을 고쳐 planogram-upload.html 에서 올린다. 이 화면 파일에 숫자를 다시 넣지 말 것. */
(function(){
  'use strict';
  function box(html){
    var d = document.getElementById('kmStaffBox'); if (!d) { d = document.createElement('div'); d.id = 'kmStaffBox'; d.style.cssText = 'padding:44px 20px;text-align:center;font:700 1.05em/1.7 system-ui,"Malgun Gothic",sans-serif'; (document.querySelector('main') || document.body).prepend(d); }
    d.innerHTML = html; return d;
  }
  window.kmStaffPage = async function(name){
    box('🔒 불러오는 중… · Loading…');
    try { window.__SD = await window.KMPData(name); }
    catch(e){
      console.warn('[staff page]', name, e.message);
      box(window.__currentUser ? '⚠️ 자료를 읽지 못했습니다. 인터넷을 확인하고 새로고침해 주세요.<br>Could not load — check the internet and reload.<br><a href="">🔄 새로고침 · Reload</a>'
        : '🔒 직원 로그인이 필요합니다 · Staff sign-in required<br><a href="./auth.html?return=' + encodeURIComponent(location.pathname + location.search) + '">로그인 · Sign in</a>');
      return;
    }
    document.getElementById('kmStaffBox').remove();
    var s = document.createElement('script'); s.text = document.getElementById('app').textContent; document.body.appendChild(s);
  };
})();
