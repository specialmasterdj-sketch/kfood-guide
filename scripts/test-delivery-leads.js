// 🛒 자체 오더 알림: 지점별 오더 책임자 + 요청한 사람에게 한 통씩 (2026-12-26 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const c={window:{},console}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','km-truck.js'),'utf8'),c); const K=c.window.KMTruck, S=K.SHOPS;
assert.deepEqual(Object.keys(K.LEADS).sort(),[...S].sort(),'모든 지점에 책임자');
S.forEach(b=>assert(K.LEADS[b].length>=2&&!K.LEADS[b].some(n=>/noh/i.test(n)),b));
const q={a:{item:'Rice',q:' x2 BOX',branch:'PEMBROKE PINES',by:'STEVE HONG'},b:{item:'Napa',q:'',branch:'PEMBROKE PINES',by:'Antonio Zhao'},c:{item:'Tofu',q:' x1',branch:'LAS OLAS',by:'MARLEN MEDINA'}};
const m=K.orderMsgs(q,'DJ'), to=b=>[...m].filter(x=>x.branch===b).map(x=>x.to).join();
assert.equal(to('PEMBROKE PINES'),'Steve Hong,Darleny Parra,Antonio Zhao','같은 사람 한 번'); assert.equal(to('LAS OLAS'),'DANIEL BANOS,MARLEN MEDINA');
const t=n=>m.find(x=>x.to===n).text; assert(/these 2 items/.test(t('Steve Hong'))&&/Rice x2 BOX/.test(t('Steve Hong'))&&/Napa/.test(t('Steve Hong'))); assert(!/Rice/.test(t('Antonio Zhao')),'요청한 사람은 자기 것만'); assert(!/Tofu/.test(t('Darleny Parra')),'다른 지점 것은 안 감');
assert(!K.orderMsgs(q,'Daniel Banos').some(x=>K.same(x.to,'daniel banos')),'자기에게는 안 보냄'); assert(K.isLead('mirna montoya','HOLLYWOOD')&&!K.isLead('Mirna Montoya','MIAMI'));
console.log('ok leads');
// 지점별 자체 오더 목록
{ const T=1.8e12,D=864e5,r=K.soRec({item:'Rice',qty:2,unit:'BOX',branch:'PEMBROKE PINES',by:'A',at:T,t:'data:big',pc:1},'2026-12-26',T+5); assert.deepEqual(JSON.parse(JSON.stringify(r)),{day:'2026-12-26',item:'Rice',qty:2,unit:'BOX',branch:'PEMBROKE PINES',by:'A',at:T,sentAt:T+5,pc:1},'작은 사진(t)은 두 번 저장하지 않음');
  const all={PEMBROKE_PINES:{a:r,b:{...r,sentAt:T+9},c:{...r,done:{by:'x',at:T}},d:{...r,done:{by:'x',at:T-4*D}}},MIAMI:{z:r}}, l=K.soList(all,'PEMBROKE PINES',T+D);
  assert.equal([...l.wait].map(x=>x.id).join(),'b,a','새것 먼저, 다른 지점은 안 섞임'); assert.equal([...l.done].map(x=>x.id).join(),'c'); assert.equal(K.soList(null,'MIAMI',T).wait.length,0); console.log('ok self order'); }
{ const r=K.ordRec({item:'Water',qty:2,unit:'BOX',branch:'LAS OLAS',by:'Marlen'},'2026-12-27','DANIEL BANOS',5e12), l=K.soList({LAS_OLAS:{a:r}},'LAS OLAS',5e12+1); assert.equal(l.wait.length,0); assert.equal(l.done[0].done.by,'DANIEL BANOS'); assert.equal(l.done[0].qty,2); console.log('ok ordered directly'); }
{ assert(K.isLead('Kwangho Noh','LAS OLAS')&&K.isLead('KWANGHO NOH','CORAL SPRINGS')&&!K.isLead('KWANGHO NOH','PEMBROKE PINES')); assert(!K.orderMsgs(q,'DJ').some(x=>/noh/i.test(x.to)),'총괄에게는 묶음 알림 없음'); console.log('ok heads'); }
