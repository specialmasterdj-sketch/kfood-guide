// 📱 아이폰 저장소(IndexedDB) 멈춤 확인 (2026-12-28 "계속 로그인 하래")
//   저장소가 응답하지 않으면 로그인 확인이 영영 안 끝난다. 6초 안에 안 열리면 한 번 새로 열고(대개 풀린다),
//   그래도 멈추면 이 폰은 localStorage 에 로그인을 보관한다(한 번만 다시 로그인). 인터넷이 느린 것과는 상관없다.
const C = 'km.idb.stuck', get = k => { try { return sessionStorage.getItem(k); } catch(_){ return null; } };
let done = false;
const ok = () => { if (done) return; done = true; try { sessionStorage.removeItem(C); } catch(_){} };
try {
  if (window.indexedDB && localStorage.getItem('km.auth.ls') !== '1') {
    const q = indexedDB.open('km-probe', 1);
    q.onsuccess = () => { try { q.result.close(); } catch(_){} ok(); };
    q.onerror = ok; q.onblocked = ok;
    setTimeout(() => {
      if (done || document.visibilityState !== 'visible') return;
      const n = +(get(C) || 0) + 1;
      try { sessionStorage.setItem(C, String(n)); if (n >= 2) { localStorage.setItem('km.auth.ls', '1'); sessionStorage.removeItem(C); } } catch(_){ return; }
      try { const a = JSON.parse(localStorage.getItem('km.authTrace') || '[]'); a.push({ t:Date.now(), p:location.pathname.split('/').pop(), e:'probe:storage-stuck', x:String(n) }); localStorage.setItem('km.authTrace', JSON.stringify(a.slice(-40))); } catch(_){}
      location.reload();
    }, 6000);
  }
} catch(_){}
