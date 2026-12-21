// 급여 메일에 소셜번호(SSN)가 나가지 않는지 — 2026-12-21 (번호는 모두 가짜)
'use strict';
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'payroll.html'), 'utf8');
function grab(name){
  const start = html.indexOf('function ' + name + '('); if (start < 0) throw new Error(name + ' 없음');
  let i = html.indexOf('{', html.indexOf(')', start)), depth = 0;
  for (; i < html.length; i++){ if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1); }
}
const strip = new Function(grab('stripSsn') + ';return stripSsn;')();
let fail = 0;
const check = (n, g, w) => { const ok = g === w; if (!ok) fail++; console.log((ok ? '✅ ' : '❌ ') + n + (ok ? '' : ' 받음: ' + JSON.stringify(g))); };
check('번호만', strip('000-12-3456'), '');
check('빈칸 구분', strip('Check 000 12 3456'), 'Check');
check('붙여 쓴 9자리', strip('000123456'), '');
check('SSN 표시와 괄호', strip('New (SSN: 000-12-3456)'), 'New');
check('뒤에 메모', strip('SS# 000-12-3456 / 40h CHECK'), '40h CHECK');
for (const m of ['Salary / Check $700.00', 'TAX 적용', '$900에서 세금적용', '954-555-0123', '9545550123', '12/14/2026', 'CHECK + 현금', '']) check('그대로: ' + m, strip(m), m);
const DATA = { total: 1160, rows: [{ name:'A B', rate:15, hours:40, current:600, memo:'000-12-3456' }, { name:'C D', rate:null, hours:null, current:560, memo:'TAX' }] };
const body = new Function('DATA', 'BRANCHES', 'BRANCH', 'TYPE', 'WEEK', 'weekRange', 'payT', grab('stripSsn') + grab('buildMailContent') + ';return buildMailContent();')
  (DATA, [{ id:'H', label:'H' }], 'H', 'cash', 'W', () => 'R', () => ({ emailStaffLine:'Staff', emailFooter:'F' })).body;
check('메일 본문', body, 'H R\n\n1) A B $15*40h=$600\n2) C D $560 (TAX)\n\nTOTAL: $1,160\nStaff: 2\n\nF');
check('저장된 메모는 그대로', DATA.rows[0].memo, '000-12-3456');
const left = (html.match(/[0-9]{3}-[0-9]{2}-[0-9]{4}(?![0-9])/g) || []).length;
check('화면 코드에 번호 없음', left, 0);
process.exit(fail ? 1 : 0);
