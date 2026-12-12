// 채팅(chat.html) — 방마다 안 읽은 글 수 (2026-12-12)
// 신고: "본인이 안 읽으면 안 읽은 숫자가 나오고, 읽으면 숫자가 없어지게 — 메시지가 왔는지 몰라 확인들을 안 한다."
// 원인: ① 숫자가 늘 1  ② 폰에서 마지막에 열었던 방은 목록 화면에서도 '보고 있는 방' 취급 → 숫자가 안 붙음
//       ③ 보고 있는 동안 온 글이 읽음 처리되지 않아 방을 나가면 숫자가 다시 붙음
'use strict';
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
function grab(name){
  const start = html.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('chat.html 에 ' + name + ' 함수가 없습니다');
  let i = html.indexOf('{', html.indexOf(')', start)), depth = 0;
  for (; i < html.length; i++){ if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1); }
}
const api = new Function(['nameSlug', 'kmRoomOnScreen', 'kmCountUnread', 'kmUnreadBadge', 'kmReadsPath', 'kmMergeReads'].map(grab).join('\n') + '\nreturn { kmRoomOnScreen, kmCountUnread, kmUnreadBadge, kmReadsPath, kmMergeReads };')();
let fail = 0;
function check(name, got, want){
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++;
  console.log((ok ? '✅' : '❌') + ' ' + name + (ok ? '' : ' — 받은 값: ' + JSON.stringify(got) + ' / 기대: ' + JSON.stringify(want)));
}
const S = (o) => Object.assign({ active:'a', opened:'a', visible:true, mobile:false, listShown:false }, o);
check('PC: 열어 놓고 보고 있는 방은 화면에 있다', api.kmRoomOnScreen('a', S()), true);
check('다른 방은 화면에 없다', api.kmRoomOnScreen('b', S()), false);
check('신고 재현: 폰에서 방 목록을 보고 있으면 마지막 방도 화면에 없다', api.kmRoomOnScreen('a', S({ mobile:true, listShown:true })), false);
check('폰에서 방 안을 보고 있으면 화면에 있다', api.kmRoomOnScreen('a', S({ mobile:true, listShown:false })), true);
check('새로고침 직후(복원만 되고 안 연 방)는 화면에 없다', api.kmRoomOnScreen('a', S({ opened:undefined })), false);
check('앱이 뒤에 가 있으면 화면에 없다', api.kmRoomOnScreen('a', S({ visible:false })), false);
const T = 1000;
const msgs = {
  m1: { ts: T - 5, sender: 'Ana' },                     // 이미 읽은 글
  m2: { ts: T + 1, sender: 'Ana' },
  m3: { ts: T + 2, sender: 'B.H.K' },                   // 내가 쓴 글
  m4: { ts: T + 3, sender: 'DJ', replies: { r1: { ts: T + 4, sender: 'HAN' }, r2: { ts: T + 5, sender: 'b.h.k ' } } },
  m5: { ts: T - 9, sender: 'Ana', replies: { r1: { ts: T + 6, sender: 'DJ' } } },   // 옛 글에 달린 새 답글
  bad: null,
};
check('안 읽은 남의 글 + 답글만 센다 (내 글·읽은 글 제외)', api.kmCountUnread(msgs, T, 'B.H.K'), 4);
check('전부 읽었으면 0', api.kmCountUnread(msgs, T + 10, 'B.H.K'), 0);
check('빈 방', api.kmCountUnread(null, T, 'B.H.K'), 0);
check('센 수가 있으면 그 수', api.kmUnreadBadge(7, 'Ana', 'B.H.K'), 7);
check('못 셌고 마지막 글이 남의 글이면 1', api.kmUnreadBadge(0, 'Ana', 'B.H.K'), 1);
check('못 셌고 마지막 글이 내 글이면 0 (다른 기기에서 내가 보낸 글)', api.kmUnreadBadge(0, 'b.h.k', 'B.H.K'), 0);
// 배선 확인
check('안 읽음 계산이 kmRoomOnScreen 을 쓴다 (id === ACTIVE_ROOM 만으로 0 처리하지 않는다)', /async function refreshUnreadCounts[\s\S]*?kmRoomOnScreen\(id, st\)/.test(html) && !/if \(id === ACTIVE_ROOM\) \{ r\.unread = 0; return; \}/.test(html), true);
check('메시지 도착 시 보고 있는 방은 읽음 처리', html.includes('kmMarkReadIfOnScreen(roomId);'), true);
check('방을 열 때 열린 방을 기록', html.includes('window.__kmRoomOpen = id;'), true);
check('볼 수 없는 방의 글은 받아 오지 않는다', html.includes('if (!_kmCanFetchRoomMsgs(id, r)) { r.unread = 1; return; }'), true);
// 🔗 기기 간 읽음 연동 (2026-12-12 "한 기기에서 보면 본인 아이디로 들어간 기기들 다 연동되게")
check('읽음 저장 위치는 지점+이름', api.kmReadsPath({ name:'B.H.K', branch:'hollywood' }), 'chat/reads/hollywood/b_h_k');
check('이름이 없으면 저장하지 않는다', api.kmReadsPath({ branch:'hollywood' }), '');
let m = api.kmMergeReads({ a: 100, b: 500 }, { a: 300, b: 200, c: 50 }, {});
check('다른 기기에서 더 늦게 읽었으면 그 시각을 따른다 / 내 쪽이 더 늦으면 그대로', m.map, { a: 300, b: 500, c: 50 });
check('바뀐 것이 있다고 알린다', m.changed, true);
check('같으면 바뀐 것 없음', api.kmMergeReads({ a: 300 }, { a: 300 }, {}).changed, false);
m = api.kmMergeReads({ a: 900 }, { a: 300 }, { a: 900 });
check('새 기기가 자동으로 채운 값은 실제 읽음이 아니므로 서버 값을 따른다', [m.map, m.auto], [{ a: 300 }, {}]);
check('읽음 시각을 서버에도 보낸다', /function setLastVisit[\s\S]{0,300}kmPushRead\(roomId, lv\[roomId\]\)/.test(html), true);
for (const f of ['apps.html', 'nav-sidebar.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  check(f + ' 배지도 서버 읽음 기록을 받아 합친다', /await kmPullChatReads\(me, FB(_DB)?\);/.test(src) && src.includes('async function kmPullChatReads('), true);
}
if (fail) { console.error('\n❌ ' + fail + '건 실패'); process.exit(1); }
console.log('\n모두 통과');
