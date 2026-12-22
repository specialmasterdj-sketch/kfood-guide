// 채팅 초안 자동 저장 회귀 테스트 (2026-12-22 사장님: 쓰다가 없어지고 지워지고 — 자동 저장돼서 이어서)
'use strict';
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
function grab(name){
  const start = html.indexOf('function ' + name + '('); if (start < 0) throw new Error(name + ' 없음');
  const nl = html.indexOf('\n', start), line = html.slice(start, nl);
  if (/\}\s*$/.test(line)) return line;
  let i = html.indexOf('{', html.indexOf(')', start)), d = 0;
  for (; i < html.length; i++){ if (html[i] === '{') d++; else if (html[i] === '}' && --d === 0) return html.slice(start, i + 1); }
}
const store = () => { const m = {}; return { m, getItem:k => k in m ? m[k] : null, setItem:(k,v) => { m[k] = v; }, removeItem:k => { delete m[k]; } }; };
const L = store(), S = store();
const api = new Function('localStorage','sessionStorage', 'let me={name:"DJ"};' + ['normName','_draftStore','_draftKey','getDraft','setDraft'].map(grab).join('\n') + '\nreturn {getDraft,setDraft,as:n=>{me={name:n}}};')(L, S);
let fail = 0; const chk = (n, c) => { if (!c) fail++; console.log((c ? '✅ ' : '❌ ') + n); };
api.setDraft('managing', 'hello'); api.setDraft('managing.r.m1', 'reply');
chk('방 글과 답글이 따로 저장', api.getDraft('managing') === 'hello' && api.getDraft('managing.r.m1') === 'reply');
chk('다른 방에는 안 나옴', api.getDraft('lasolas') === '');
api.as('Ana'); chk('다른 사람에게는 안 보임', api.getDraft('managing') === ''); api.as('DJ');
api.setDraft('managing', ''); chk('보내면 지워짐', api.getDraft('managing') === '');
api.setDraft('hr_inquiries', 'secret'); api.setDraft('hrform', 'secret'); api.setDraft('payroll.r.m1', 'secret');
chk('HR·급여 글은 기기에 남지 않음', !JSON.stringify(L.m).includes('secret') && api.getDraft('hrform') === 'secret');
chk('편집 창이 바깥 클릭으로 닫히지 않음', !html.includes('if (e.target === ov) ov.remove(); });\n  ov.querySelector(\'#__edit'));
const up = fs.readFileSync(path.join(__dirname, '..', 'updates.html'), 'utf8');
chk('공지 창이 바깥 클릭으로 닫히지 않음 + 이어쓰기', up.includes("o.id !== 'composeOverlay'") && up.includes('resumeDraft();'));
process.exit(fail ? 1 : 0);
