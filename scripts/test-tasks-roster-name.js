// 업무 지시(tasks.html) — 명단 이름과 가입 이름 철자가 다른 직원 (2026-12-04)
// 사건: 라스올라스 다니엘 매니저 "직원들이 업무를 못 받는다". 명단 'Marlene Medina' ↔ 가입 'MARLEN MEDINA',
//       'Yeysalin Nieves' ↔ 'YEYZALIN NIEVES', 'Litsy Abigail Vazquez Mendoza' ↔ 'LITZY' — 한 글자 차이로 대조 실패.
// 기대: 명단에 딱 한 명만 걸릴 때 그 명단 이름으로 온 업무가 본인에게 보인다. 애매하면 아무도 고르지 않는다.
'use strict';
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'tasks.html'), 'utf8');
function grab(name){
  const start = html.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('tasks.html 에 ' + name + ' 함수가 없습니다');
  let i = html.indexOf('{', html.indexOf(')', start)), depth = 0;
  for (; i < html.length; i++){ if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1); }
}
const api = new Function('let NAME_ALIAS = {}; let MY_ROSTER_NAME = ""; let me = null;\n' +
  ['_normAssignName', '_canonName', '_nameTokens', '_lev1', '_tokNear', 'kmRosterNameFor', '_namesMatch', 'isAssignedToMe'].map(grab).join('\n') +
  '\nreturn { kmRosterNameFor, _namesMatch, _lev1, isAssignedToMe, set(m, r){ me = m; MY_ROSTER_NAME = r; } };')();
let fail = 0;
function check(name, got, want){
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++;
  console.log((ok ? '✅' : '❌') + ' ' + name + (ok ? '' : ' — 받은 값: ' + JSON.stringify(got) + ' / 기대: ' + JSON.stringify(want)));
}
// 라스올라스 실제 명단 (2026-12-04)
const ROSTER = ['Isaiah Holloway','Alejandro Lopez','Briyeth Ayala','Jose Aguilar','Mai Garcia','Jorge Soto','Deyse Marisol','Alba Maria Delgado','Yanci','Mayra Lopez','Aly','Genesis Guerrero','Diana','Alejandra Rodas','Daniel Banos','Marlene Medina','Jason','Alexis','Daisy Margarita Velasquez','Yeysalin Nieves','Litsy Abigail Vazquez Mendoza','Rudy Rivera','Stephanie Medina','Kevin Medina','Anthony Jimenez'];
check('신고 재현: 예전 대조는 MARLEN ↔ Marlene 을 못 맞춘다', api._namesMatch('Marlene Medina', 'MARLEN MEDINA'), false);
check('MARLEN MEDINA → Marlene Medina', api.kmRosterNameFor('MARLEN MEDINA', ROSTER), 'Marlene Medina');
check('YEYZALIN NIEVES → Yeysalin Nieves', api.kmRosterNameFor('YEYZALIN NIEVES', ROSTER), 'Yeysalin Nieves');
check('LITZY → Litsy Abigail Vazquez Mendoza', api.kmRosterNameFor('LITZY', ROSTER), 'Litsy Abigail Vazquez Mendoza');
check('이미 정확히 맞는 사람은 건드리지 않는다', [api.kmRosterNameFor('ALEJANDRO LOPEZ', ROSTER), api.kmRosterNameFor('KEVIN', ROSTER), api.kmRosterNameFor('Stephanie', ROSTER)], ['', '', '']);
check('짧은 외자 이름은 추측하지 않는다 (ALMA ↔ Alba)', api.kmRosterNameFor('ALMA', ROSTER), '');
check('명단에 없는 사람은 아무도 고르지 않는다', [api.kmRosterNameFor('SONIA AGUILAR', ROSTER), api.kmRosterNameFor('Kendell Raymundo', ROSTER), api.kmRosterNameFor('+19295019399', ROSTER)], ['', '', '']);
check('두 명이 걸리면 고르지 않는다', api.kmRosterNameFor('MARLEN MEDINA', ROSTER.concat(['Marlena Medina'])), '');
check('성만 같은 다른 사람과 섞이지 않는다 (LILIANA RODAS ↔ Alejandra Rodas)', api.kmRosterNameFor('Liliana Rodas', ROSTER), '');
check('한 글자 차이 판정', [api._lev1('marlen', 'marlene'), api._lev1('yeyzalin', 'yeysalin'), api._lev1('litzy', 'litsy'), api._lev1('maria', 'mario'), api._lev1('daniel', 'daniela'), api._lev1('medina', 'molina')], [true, true, true, true, true, false]);
// 업무가 실제로 보이는지
const task = (to) => ({ assignedTo: to, assignedToId: to, branchId: 'LASOLAS' });
api.set({ name: 'MARLEN MEDINA', branch: 'LASOLAS' }, '');
check('고치기 전: Marlene Medina 앞으로 온 업무가 MARLEN 폰에 안 뜬다', api.isAssignedToMe(task('Marlene Medina')), false);
api.set({ name: 'MARLEN MEDINA', branch: 'LASOLAS' }, 'Marlene Medina');
check('고친 뒤: 뜬다', api.isAssignedToMe(task('Marlene Medina')), true);
check('남의 업무는 여전히 안 뜬다', [api.isAssignedToMe(task('Stephanie Medina')), api.isAssignedToMe(task('Kevin Medina')), api.isAssignedToMe(task('Yeysalin Nieves'))], [false, false, false]);
check("'본 지점 전체' 업무는 그대로 뜬다", api.isAssignedToMe(task('*')), true);
if (fail){ console.error('\n💥 ' + fail + '건 실패'); process.exit(1); }
console.log('\n🎉 명단 이름 대조 검증 전체 통과');
