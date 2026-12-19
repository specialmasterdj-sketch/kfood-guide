// 📇 도매 → 지점 담당자 연락: 방 번호는 chat.html 과 같고, 전화번호는 공개 코드에 없어야 한다
const fs=require('fs'),path=require('path'),assert=require('assert');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
const h=rd('wholesale-team.html'),c=rd('chat.html');
const f=new Function(h.split('/*CALC-START*/')[1].split('/*CALC-END*/')[0]+';return {normName,roomId,ph10,reqText}')();
const chat=new Function(/function normName\(s\)\{.*\}/.exec(c)[0]+'\n'+/function mkDmRoomId\(a, b\)\{[\s\S]*?\n\}/.exec(c)[0]+';return mkDmRoomId')();
const team=new Function(/const NOH=[\s\S]*?\n\];\nconst ALL=.*/.exec(h)[0]+';return {TEAM,ALL}')();
const at=s=>team.TEAM.find(x=>x[0]===s)[1].some(p=>p[0]==='KWANGHO NOH');
assert(at('Coral Springs')&&at('Las Olas')&&!at('Hollywood'));
assert.equal(team.ALL.length,14); assert.equal(team.ALL.filter(p=>p[0]==='KWANGHO NOH').length,1);
for(const me of ['Steve Hong','DJ']) for(const p of team.ALL) assert.equal(f.roomId(me,p[0]),chat(me,p[0]));
assert.equal(f.roomId('DJ','H.KIM'),'dm__DJ__HKIM'); assert.equal(f.roomId('HAN','HAN'),'');
assert.equal(f.ph10('+1 (954) 555-0100'),'9545550100'); assert.equal(f.ph10('123'),'');
assert.equal(f.reqText(' \n','x',''),'');
const r=f.reqText('Kimchi × 6\n\nRice × 2','Cafe','2026-12-21');
assert(r.startsWith('🚚 Wholesale request / Pedido mayoreo: Kimchi × 6 (+1)\n')); assert(r.includes('• Rice × 2')&&r.includes('12/21/2026')&&r.includes('Cafe'));
const body=h.slice(h.indexOf('const TEAM=')); assert(!/\d{3}[-. )]*\d{3}[-. ]*\d{4}/.test(body.split('/*CALC-START*/')[0].replace(/'[A-Za-z0-9]{28}'/g,'')),'전화번호가 코드에 있음');
for(const p of ['wholesale.html','wholesale-map.html']) assert(rd(p).includes('./wholesale-team.html'));
console.log('✅ test-wholesale-team 통과');
