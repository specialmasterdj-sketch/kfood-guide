// 🥬 매니징 룸 신선 데일리 = 하루 한 장의 지점별 표 (2026-12-30)
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const grab = re => { const m = s.match(re); if (!m) { console.log('FAIL not found', re); process.exit(1); } return m[0]; };
const B = fs.readFileSync(path.join(__dirname, '..', 'km-store-board.js'), 'utf8'), K = {};
new Function('window', 'document', 'fetch', B)(K, {}, (...a) => K.fetch(...a));
const src = [grab(/const _isFreshReport = [\s\S]*?\nfunction _computeReportGroups/).replace(/function _computeReportGroups$/, ''),
  grab(/function _isTaskNotifyMsg\(m\)\{[\s\S]*?\n\}/), grab(/function _isAutoReportMsg\(m\)\{[\s\S]*?\n\}/), grab(/function _computeReportGroups\(list\)\{[\s\S]*?\n\}/)].join('\n');
const mk = (MSGS, MUST_SENT) => new Function('MSGS', 'MUST_SENT', 'kmStoreBoard', `const LANG='en',ACTIVE_ROOM='managing',__rptOpen={},escapeHtml=x=>String(x),fmtMsgTime=()=>'',window={kmStoreBoard};${src};return {open:__rptOpen,inner:_freshBoardInner,groups:_computeReportGroups}`)(MSGS, MUST_SENT || {}, K.kmStoreBoard);
const T = Date.parse('2026-12-01T15:00:00Z'), D = '2026-12-01';
let n = 0; const rep = (store, zone, l3, min) => ({ id:'m' + (++n), sender:'A', ts:T + min * 60000, text:'🥬 신선 데일리 — x · y\n📅 ' + D + '\n' + l3, _keyReport:{ kind:'fresh', zone, store, date:D } });
const list = [rep('pembroke','produce','✓ 127/127 확인 · 🟡 부족 2 · ✗ 없음·안됨 49', 1), rep('pembroke','beef','✓ 32/32 확인 · ✗ 없음·안됨 9', 2),
  { id:'talk', sender:'B', ts:T + 3 * 60000, text:'hello everyone in the room' }, rep('miami','pork','✓ 31/31 확인 · ✗ 없음 0', 4), rep('pembroke','beef','✓ 32/32 확인 · ✗ 없음·안됨 3', 5),
  { id:'d', sender:'C', senderBranch:'HOLLYWOOD', ts:T, text:'📅 ' + D, _dailyReport:true }];
const A = mk(list), g = A.groups(list), shut = A.inner(D); A.open['freshday|' + D] = true; const h = A.inner(D);
ok(/Pembroke <u>▾<\/u><\/b><span class="part">2\/7 <i class="no">✗52/.test(shut) && /Hollywood <u>▾<\/u><\/b><span class="zero">0\/7<\/span>.*?<span class="full">✓/.test(shut) && !shut.includes('<table'), '최근 날: 지점별 핵심 한 줄');
ok(/Pembroke<b>2\/8</.test(mk(list.concat([Object.assign(rep('miami','beef','✓ 1/1 확인', 9), { id:'nx', _keyReport:{ kind:'fresh', zone:'beef', store:'miami', date:'2026-12-02' } })])).inner(D)), '지난 날: 지점별 보고 수만');
ok(mk([{ id:'i', sender:'C', senderBranch:'MIAMI', ts:T, _dailyReport:true, text:'📅 ' + D + '\n\n🚨 이슈: cooler down' }]).inner(D).includes('cooler down'), '이슈는 접혀 있어도 보임');
const row = b => h.split('<tr').find(x => x.includes('>' + b + '<')) || '';
ok(g.d && g.d.head && g.d.fresh && g.d.count === 5 && g.m1, '신선 데일리와 매장 보고가 한 묶음'); ok(!g.talk, '대화는 그대로');
ok(A.groups([list[0]]).m1, '한 건이어도 표로');
ok(/✗49/.test(row('Pembroke')) && /▼2/.test(row('Pembroke')), '없음·부족 수');
ok(/✗3</.test(row('Pembroke')) && !/✗9</.test(row('Pembroke')), '다시 낸 부문은 마지막 것');
ok(row('Miami').includes('<td>✓</td>') && (row('Miami').match(/miss/g) || []).length === 7, '이상 없음 ✓ · 지난 날 안 낸 칸 빨강');
ok(row('Hollywood').includes('<td>✓</td>') && row('Hollywood').includes('toggleStoreDetail'), '매장 보고 ✓ · 누르면 세부');
ok(['Miami','Pembroke','Hollywood','Coral','Las Olas'].every(row), '다섯 지점 모두'); ok(!h.includes('🏆'), 'Must-Stock 자료가 없는 날은 칸을 만들지 않음');
ok(/\.fresh-board\{flex-shrink:0;/.test(B), '방이 길어도 표가 눌려 지점 줄이 잘리지 않음');
ok(['업무 현황 빠른 공지','긴급 오더 요청','Quick work updates','Avisos de trabajo'].every(x => s.includes(x)), '매니징 룸 성격 메모 (한·영·스페인어)');
// 매장 상황 보고 접기
const info = new Function(grab(/function _storeReportInfo\(text\)\{[\s\S]*?\n\}/) + ';return _storeReportInfo')();
const L1 = info('📋 일일 매니저 보고 — 펨브로크\n📅 2026-12-30 · A · 8:59 PM\n\n👥 근무: X, Y (7 to 9)\n\n📋 오늘 직원 활동:\n⏳ Incomplete: 13\n   · [Aisle 1]\n\n🧊 냉동·냉장 (3/27 측정):\n   🚨 F1 = 40°\n   ⏳ 24개 장비 미측정\n\n🚨 이슈: 냉장고 고장\n수리 요청\n\n📝 메모: m');
ok(L1.duty === 'X, Y (7 to 9)' && L1.left === '13' && L1.temp === '3/27' && L1.hot === 1 && L1.issue === '냉장고 고장 수리 요청', '매장 보고 요약 ' + JSON.stringify(L1));
const L2 = info('👥 근무: X\n\n🧊 냉동·냉장: ✅ 이상무'); ok(!L2.issue && !L2.left && !L2.temp, '이슈 없으면 비움');
const sd = mk([Object.assign(rep('miami','beef','✓ 1/1 확인 · ✗ 없음·안됨 4', 1), { replies:{ a:{ text:'x' } } }), { id:'mr', sender:'Zed', senderBranch:'MIAMI', ts:T, _dailyReport:true, text:'📅 ' + D + '\n\n👥 근무: X\n\n📦 배달 받음: Rhee\n\n📝 메모: hi <b>' }]); sd.open['detail|' + D + '|miami'] = true;
const dh = sd.inner(D);
ok(/scrollToMsg\('mr'\)/.test(dh) && dh.includes('On duty: X') && dh.includes('Received: Rhee') && dh.includes('Note: hi'), '지점을 누르면 매니저 리포트 핵심과 전체 글 링크');
ok(s.includes("top500.html?top=1000&branch=' + br"), '키 아이템은 누른 지점으로 열림');
ok(/Beef <b>✗4/.test(dh) && /replies 1/.test(dh), '지점을 누르면 부문별 결과와 답글');
// 🌡 온도 · 영업준비 보고도 묶음으로 (오더 요청은 방에 그대로)
const tm = { id:'tm', sender:'Ana', senderBranch:'MIAMI', ts:T, _tempDailyReport:true, text:'🌡 일일 온도 보고 — MIAMI\n📅 ' + D + ' · 오전\n📊 총 45회 측정 · ✅ 32 · ⚠️ 5 · 🚨 8\n\n⚠️ 이상 3건:\n   🚨 [오전] Open cooler = 43° (목표 32~40°)\n   ⚠️ [오전] Drink = 41° (목표 32~40°)\n   🚨 [오후] Open cooler = 45° (목표 32~40°)', meta:{ kind:'temp_daily_complete', branch:'MIAMI', date:D, normal:32, warn:5, danger:8 } };
const tl = [tm, { id:'ts', sender:'Bo', senderBranch:'LASOLAS', ts:T, text:'🌡 일일 온도 보고\n📅 ' + D + '\n   🚨 F1 = 45°F', meta:{ kind:'temp_daily_summary', branch:'LASOLAS' } }, { id:'dc', sender:'C', senderBranch:'MIAMI', ts:T, text:'🕙 x', meta:{ kind:'dept_check', branch:'MIAMI', date:D, ok:1, warn:2, bad:3 } },
  { id:'od', sender:'C', senderBranch:'MIAMI', ts:T, text:'🚚 [Miami] 오더 요청', meta:{ kind:'dept_check_orders', branch:'MIAMI', date:D } }, { id:'hv', sender:'x', senderBranch:'MIAMI', ts:T, text:'🚨 경유 품목', meta:{ kind:'hub_violation', branch:'MIAMI' } }];
const tb = mk(tl), tg = tb.groups(tl); ok(tg.tm && tg.ts && tg.dc && !tg.od && !tg.hv, '온도·영업준비는 묶음, 오더 요청·경고는 방에');
ok(/Miami.*?– <i class="no">🌡8</.test(tb.inner(D)) && /Las Olas.*?🌡1/.test(tb.inner(D)), '지점 줄에 온도 위험 수'); tb.open['detail|' + D + '|miami'] = true;
ok(/Open cooler <b>43° · 45°</.test(tb.inner(D)) && tb.inner(D).includes("scrollToMsg('tm')") && tb.inner(D).includes('❌ 3'), '세부에 이상 장비와 전체 글');
ok(s.includes('if (!_o) continue;'), '매장 보고는 접혀서 나옴');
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
