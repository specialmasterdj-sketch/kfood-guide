// ============================================================
// km-branch-pref.js — 자주 쓰는 지점 기억 (이 기기)
// 2026-12-07 사장님: "한번 라스올라스에서 업무를 했거나 하는 빈도가 높으면
//   지점 설정을 다시 마이애미로 바꾸지 말고 자주쓰는 지점으로 먼저 보이게"
//   → 지점을 고르거나 그 지점으로 일하면 기록, 다음에 열면 마지막 지점 → 없으면 제일 많이 쓴 지점.
//   페이지마다 따로 기억하던 것(hub.branch·expiry.branch·km_branch·t1kTrack.view·hubRoute.view)을 한 곳에서 같이 본다.
//   ⚠ 권한은 바꾸지 않는다 — 지점을 못 고르는 직원 화면은 각 페이지의 잠금이 그대로 이긴다.
// ============================================================
(function(){
  var KEY = 'km.branchUse', LAST = 'km.lastBranch';
  var IDS = ['MIAMI','PEMBROKE_PINES','HOLLYWOOD','CORAL_SPRINGS','LASOLAS','WEST_PALM'];
  function rd(){ try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch(e){ return {}; } }
  window.kmBranchPref = {
    // 지점으로 일했다 — 기록 (같은 지점 같은 날 여러 번은 1번)
    use: function(id){
      if (IDS.indexOf(id) < 0) return;
      try {
        var u = rd(), d = new Date().toISOString().slice(0, 10), r = u[id] || { n: 0 };
        if (r.d !== d){ r.n = (r.n || 0) + 1; r.d = d; }
        r.t = Date.now(); u[id] = r;
        localStorage.setItem(KEY, JSON.stringify(u)); localStorage.setItem(LAST, id);
      } catch(e){}
    },
    // 먼저 보일 지점: 마지막 → 제일 많이 쓴 → fallback
    get: function(valid, fallback){
      var ok = function(x){ return x && (!valid || valid.indexOf(x) >= 0); };
      try {
        var last = localStorage.getItem(LAST); if (ok(last)) return last;
        var u = rd(), best = null;
        Object.keys(u).forEach(function(k){ if (ok(k) && (!best || (u[k].n || 0) > (u[best].n || 0) || ((u[k].n || 0) === (u[best].n || 0) && (u[k].t || 0) > (u[best].t || 0)))) best = k; });
        if (best) return best;
      } catch(e){}
      return fallback;
    }
  };
})();
