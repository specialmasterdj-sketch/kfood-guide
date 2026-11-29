// 지점 지출(expense-log.html) 시작 지점·입력자 소속 표시 — 2026-11-29
// 사건: 마이애미 지출에 코랄 매니저 입력이 섞임. 지점을 고른 적 없는 기기는 무조건 마이애미로 시작했기 때문.
// 기대: ① 처음엔 로그인한 사람의 소속 지점으로 시작 ② 소속과 다른 지점에 입력된 건은 표시된다.
'use strict';
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'expense-log.html'), 'utf8');
function grab(name){
  const start = html.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('expense-log.html 에 ' + name + ' 함수가 없습니다');
  let i = html.indexOf('{', html.indexOf(')', start)), depth = 0;
  for (; i < html.length; i++){ if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1); }
}
const ids = ['MIAMI', 'PEMBROKE_PINES', 'HOLLYWOOD', 'CORAL_SPRINGS', 'LASOLAS', 'WEST_PALM'];
const BRANCH_BY_ID = Object.fromEntries(ids.map(id => [id, { id, ko: id }]));
const api = new Function('BRANCH_BY_ID', ['normBranchId', 'pickStartBranch', 'creatorOtherBranch'].map(grab).join('\n') +
  '\nreturn { normBranchId, pickStartBranch, creatorOtherBranch };')(BRANCH_BY_ID);
let fail = 0;
function check(name, got, want){
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++;
  console.log((ok ? '✅' : '❌') + ' ' + name + (ok ? '' : ' — 받은 값: ' + JSON.stringify(got) + ' / 기대: ' + JSON.stringify(want)));
}
// ① 시작 지점
check('지점을 고른 적 없는 코랄 매니저 → 코랄로 시작 (신고 재현: 예전엔 마이애미)', api.pickStartBranch(null, { name: 'A', branch: 'CORAL_SPRINGS' }), 'CORAL_SPRINGS');
check('직접 고른 지점이 있으면 그것이 우선', api.pickStartBranch('HOLLYWOOD', { branch: 'CORAL_SPRINGS' }), 'HOLLYWOOD');
check('저장된 값이 엉뚱하면 소속 지점', api.pickStartBranch('NOWHERE', { branch: 'LASOLAS' }), 'LASOLAS');
check('소속을 모르면 마이애미', [api.pickStartBranch(null, null), api.pickStartBranch(null, { branch: 'HQ' })], ['MIAMI', 'MIAMI']);
check('소속 지점 표기가 달라도 알아본다',
  ['coral springs', '코럴 스프링스', '할리우드', 'Las Olas', 'Fort Lauderdale', 'West Palm Beach', 'Pembroke', '마이애미'].map(api.normBranchId),
  ['CORAL_SPRINGS', 'CORAL_SPRINGS', 'HOLLYWOOD', 'LASOLAS', 'LASOLAS', 'WEST_PALM', 'PEMBROKE_PINES', 'MIAMI']);
// ② 입력자 소속 표시
check('마이애미에 코랄 매니저가 입력 → 표시', api.creatorOtherBranch({ branch: 'MIAMI', createdByBranch: 'CORAL_SPRINGS', createdByRole: 'MANAGER' }), 'CORAL_SPRINGS');
check('자기 지점에 입력 → 표시 없음', api.creatorOtherBranch({ branch: 'MIAMI', createdByBranch: 'MIAMI' }), '');
check('코랄로 옮긴 뒤에는 표시 없음', api.creatorOtherBranch({ branch: 'CORAL_SPRINGS', createdByBranch: 'CORAL_SPRINGS', movedFrom: 'MIAMI' }), '');
check('소속 기록이 없는 옛 항목 → 표시 없음', api.creatorOtherBranch({ branch: 'MIAMI' }), '');
check('본사(전무·오너) 입력은 표시하지 않는다', [api.creatorOtherBranch({ branch: 'MIAMI', createdByBranch: 'HOLLYWOOD', createdByRole: '전무' }), api.creatorOtherBranch({ branch: 'MIAMI', createdByBranch: 'HOLLYWOOD', createdByRole: 'OWNER' })], ['', '']);
check("화면 코드에 '무조건 마이애미' 시작이 남아 있지 않다", /getItem\('expense\.branch'\) \|\| 'MIAMI'/.test(html), false);
if (fail){ console.error('\n💥 ' + fail + '건 실패'); process.exit(1); }
console.log('\n🎉 지출 시작 지점·입력자 소속 검증 전체 통과');
