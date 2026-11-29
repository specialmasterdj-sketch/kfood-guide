// 지점 지출(expense-log.html) 체크 번호 중복 검사 — 2026-11-29
// 사건: 체크 용지(상호)가 지점마다 달라 번호가 겹치는데, 다른 지점에 같은 번호가 있으면 "이미 사용된 체크 번호" 경고가 떴다.
// 기대: 중복은 "지점 + 체크 번호" 기준 — 같은 지점의 같은 번호만 중복.
'use strict';
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'expense-log.html'), 'utf8');
function grab(name){
  const start = html.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('expense-log.html 에 ' + name + ' 함수가 없습니다');
  let i = html.indexOf('{', html.indexOf(')', start)), depth = 0;
  for (; i < html.length; i++){ if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1); }
}
const findDupCheck = new Function(grab('findDupCheck') + '\nreturn findDupCheck;')();
let fail = 0;
function check(name, got, want){
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++;
  console.log((ok ? '✅' : '❌') + ' ' + name + (ok ? '' : ' — 받은 값: ' + JSON.stringify(got) + ' / 기대: ' + JSON.stringify(want)));
}
const EXP = [
  { id: 'a', type: 'check', branch: 'MIAMI', checkNumber: '3793', vendor: 'ASAMI FOODS' },
  { id: 'b', type: 'check', branch: 'HOLLYWOOD', checkNumber: ' 7440 ', vendor: 'WISMETTAC' },
  { id: 'c', type: 'cash', branch: 'HOLLYWOOD', checkNumber: '3793' },
  { id: 'd', type: 'check', branch: 'LASOLAS', checkNumber: 5946 },
];
check('다른 지점의 같은 번호는 중복 아님 (신고 재현)', findDupCheck(EXP, 'HOLLYWOOD', '3793'), null);
check('같은 지점의 같은 번호는 중복', (findDupCheck(EXP, 'MIAMI', '3793') || {}).id, 'a');
check('앞뒤 공백 무시', (findDupCheck(EXP, 'HOLLYWOOD', '7440') || {}).id, 'b');
check('숫자로 저장된 번호도 잡는다', (findDupCheck(EXP, 'LASOLAS', '5946') || {}).id, 'd');
check('체크가 아닌 지출은 보지 않는다', findDupCheck([EXP[2]], 'HOLLYWOOD', '3793'), null);
check('빈 번호는 중복 아님', findDupCheck(EXP, 'MIAMI', '  '), null);
check('화면 코드에 지점을 안 보는 옛 검사가 남아 있지 않다', /EXPENSES\.find\(e => e\.type === 'check' && String\(e\.checkNumber/.test(html), false);
if (fail){ console.error('\n💥 ' + fail + '건 실패'); process.exit(1); }
console.log('\n🎉 체크 번호 중복 검사 전체 통과');
