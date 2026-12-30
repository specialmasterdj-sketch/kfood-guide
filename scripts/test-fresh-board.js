// 🥬 매니징 룸 신선 데일리 = 하루 한 장의 지점별 표 (2026-12-30)
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const grab = re => { const m = s.match(re); if (!m) { console.log('FAIL not found', re); process.exit(1); } return m[0]; };
const B = fs.readFileSync(path.join(__dirname, '..', 'km-store-board.js'), 'utf8'), K = {};
new Function('window', 'document', 'fetch', B)(K, {}, (...a) => K.fetch(...a));
const src = [grab(/const _isFreshReport = [\s\S]*?\nfunction _computeReportGroups/).replace(/function _computeReportGroups$/, ''),
  grab(/function _isTaskNotifyMsg\(m\)\{[\s\S]*?\n\}/), grab(/function _isAutoReportMsg\(m\)\{[\s\S]*?\n\}/), grab(/function _computeReportGroups\(list\)\{[\s\S]*?\n\}/)].join('\n');
const mk = (MSGS, MUST_SENT) => new Function('MSGS', 'MUST_SENT', 'kmStoreBoard', `const LANG='en',ACTIVE_ROOM='managing',__rptOpen={},escapeHtml=x=>String(x),window={kmStoreBoard};${src};return {open:__rptOpen,inner:_freshBoardInner,groups:_computeReportGroups}`)(MSGS, MUST_SENT || {}, K.kmStoreBoard);
const T = Date.parse('2026-12-01T15:00:00Z'), D = '2026-12-01';
let n = 0; const rep = (store, zone, l3, min) => ({ id:'m' + (++n), sender:'A', ts:T + min * 60000, text:'🥬 신선 데일리 — x · y\n📅 ' + D + '\n' + l3, _keyReport:{ kind:'fresh', zone, store, date:D } });
const list = [rep('pembroke','produce','✓ 127/127 확인 · 🟡 부족 2 · ✗ 없음·안됨 49', 1), rep('pembroke','beef','✓ 32/32 확인 · ✗ 없음·안됨 9', 2),
  { id:'talk', sender:'B', ts:T + 3 * 60000, text:'hello everyone in the room' }, rep('miami','pork','✓ 31/31 확인 · ✗ 없음 0', 4), rep('pembroke','beef','✓ 32/32 확인 · ✗ 없음·안됨 3', 5),
  { id:'d', sender:'C', senderBranch:'HOLLYWOOD', ts:T, text:'📅 ' + D, _dailyReport:true }];
const A = mk(list), g = A.groups(list), shut = A.inner(D); A.open['freshday|' + D] = true; const h = A.inner(D);
ok(shut.includes('4 reports') === false && /3 reports/.test(shut) && !shut.includes('<table'), '방에서는 하루 한 줄로 접힘');
const row = b => h.split('<tr').find(x => x.includes('>' + b + '<')) || '';
ok(g.m1 && g.m1.head && g.m1.fresh && g.m1.count === 4, '여러 지점의 보고가 한 묶음'); ok(!g.talk && !g.d, '대화·매장 보고는 그대로');
ok(A.groups([list[0]]).m1, '한 건이어도 표로');
ok(/✗49/.test(row('Pembroke')) && /▼2/.test(row('Pembroke')), '없음·부족 수');
ok(/✗3</.test(row('Pembroke')) && !/✗9</.test(row('Pembroke')), '다시 낸 부문은 마지막 것');
ok(row('Miami').includes('<td>✓</td>') && (row('Miami').match(/miss/g) || []).length === 7, '이상 없음 ✓ · 지난 날 안 낸 칸 빨강');
ok(row('Hollywood').includes('<td>✓</td>') && !row('Hollywood').includes('data-has'), '매장 보고 ✓');
ok(['Miami','Pembroke','Hollywood','Coral','Las Olas'].every(row), '다섯 지점 모두'); ok(!h.includes('🏆'), 'Must-Stock 자료가 없는 날은 칸을 만들지 않음');
ok(/\.fresh-board\{flex-shrink:0;/.test(B), '방이 길어도 표가 눌려 지점 줄이 잘리지 않음');
ok(['업무 현황 빠른 공지','긴급 오더 요청','Quick work updates','Avisos de trabajo'].every(x => s.includes(x)), '매니징 룸 성격 메모 (한·영·스페인어)');
// 첫 화면 (tasks.html)
const tk = fs.readFileSync(path.join(__dirname, '..', 'tasks.html'), 'utf8');
ok(tk.includes('if (empSeesBoard()) return empBoardBar(cur, fix);') && !tk.includes('empStoreBoardHtml'), '지점 버튼과 표는 한 자리 (이름 중복 없음)'); ok(/emp-goal\.mini:not\(\.open\) \.txt\{[^}]*line-clamp:2/.test(tk), '이번 주 목표는 두 줄로');
(async () => {
const today = K.kmStoreBoard.nyDay(Date.now()), res = v => ({ ok:true, json: async () => v });
K.fetch = async u => u.includes('fresh/sent') ? res({ a:{ store:'miami', zone:'beef', low:1, no:2 } }) : u.includes('must/sent') ? res({ MIAMI:{ total:2559, chk:3 } }) : res({ x:{ _dailyReport:true, ts:Date.now(), text:'📅 ' + today, senderBranch:'MIAMI' } });
const d = await K.kmStoreBoard.loadToday(); ok(d.fresh['miami|beef'].no === 2 && d.daily.MIAMI && d.must.MIAMI, '오늘 제출 기록 읽기');
const t2 = K.kmStoreBoard.table(Object.assign({ lang:'ko', row:(s, b) => "f('" + b + "')", open:() => false }, d)); const c2 = K.kmStoreBoard.count(d, 'MIAMI'); ok(c2.n === 2 && c2.of === 9, '지점 보고 수'); ok(t2.includes('✗2') && t2.includes('0%'), '숫자 표시');
K.fetch = async () => ({ ok:false, status:403 }); let threw = false; try { await K.kmStoreBoard.loadToday(); } catch(_){ threw = true; } ok(threw, '못 읽으면 안 냄으로 표시하지 않고 오류');
console.log(fail ? 'fresh-board FAILED ' + fail : 'fresh-board OK'); process.exit(fail ? 1 : 0);
})();
