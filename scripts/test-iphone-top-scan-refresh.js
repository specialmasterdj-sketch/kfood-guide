// 아이폰: 윗줄 노치 가림 · 바코드 스캔 · 새로고침 (2026-12-27)
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const SA = 'env(safe-area-inset-top,0px)';
ok(rd('tasks.html').includes('.topbar{box-sizing:border-box;padding-top:calc(' + SA), 'tasks 윗줄 안전 영역');
ok(/\.topbar\{padding-left:58px[^}]*safe-area-inset-top/.test(rd('chat.html')), 'chat 윗줄 안전 영역');
ok(/'#kmBackBar\{padding-top:calc\(env\(safe-area-inset-top/.test(rd('km-back-button.js')), '공통 윗줄 안전 영역');
const L = rd('lookup.html');
ok(L.includes('viewport-fit=cover'), 'lookup viewport-fit');
ok(/km-scan\.js/.test(L) && /KMScan\.open\(/.test(L), 'lookup 은 km-scan.js 로 스캔');
ok(!/decodeFromConstraints/.test(L), '재생 중이면 멈추는 옛 ZXing 영상 읽기 제거');
ok(/onFail: showPhotoFallback/.test(L) && /O\.onFail/.test(rd('km-scan.js')), '카메라 실패 → 사진 단추');
const N = rd('nav-sidebar.js');
ok(/window\.kmHardRefresh = hardRefresh/.test(N) && /navigator\.standalone === true/.test(N) && /data-km-refresh/.test(N), '당겨서 새로고침 · 메뉴 새로고침');
ok(/kmHardRefresh/.test(rd('fb-auth-fetch.js')) && /kmHardRefresh/.test(rd('tasks.html')), '업데이트 단추도 새 화면을 받아서 연다');
for (const f of ['expiry','checksheet','top500','temp','barcode-reference','store-map','price-audit']) {
  const s = rd(f + '.html');
  ok(/src="\.\/km-scan\.js\?v=\d+"/.test(s) && /KMScan\.(read|start)\(/.test(s), f + ' 은 km-scan.js 로 읽는다');
  ok(!/decodeFrom(Constraints|VideoDevice|VideoElement)/.test(s), f + ' 옛 ZXing 영상 읽기 제거');
}
for (const f of ['dispatch','dispatch-lasolas','dispatch-order-lasolas','price-audit']) ok(rd(f + '.html').includes('padding:calc(' + SA), f + ' 윗줄 안전 영역');
for (const f of ['nav-sidebar.js','km-back-button.js']) ok(/maximum-scale=1/.test(rd(f)), f + ' 입력칸 확대 막기');
console.log(fail ? 'iphone FAILED ' + fail : 'iphone OK'); process.exit(fail ? 1 : 0);
