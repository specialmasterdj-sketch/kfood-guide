// 🚚🚚 차 두 대가 다른 동선으로 동시에 (2026-12-25 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const c={window:{},localStorage:{getItem:()=>null},console,Date,Math,JSON}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','km-delivery.js'),'utf8'),c);
const K=c.window.KMDelivery,J=x=>JSON.parse(JSON.stringify(x)),M=60000,T=1.8e12;
let v=K.cars({leave:{OUT:{at:T}},driver:{name:'DJ',by:'DJ'}},'2026-12-25'); assert.equal(v.length,2);
assert.deepEqual(J(K.routeOf(v[0])),['CORAL_SPRINGS','BACK']); assert.deepEqual(J(K.routeOf(v[1])),['HOLLYWOOD','PEMBROKE_PINES','BACK']); assert.equal(v[1].name,'Daniel Banos');
let p=K.plan(v[0],T); assert.deepEqual(J(p.stops.map(s=>[s.id,(s.eta-T)/M])),[['CORAL_SPRINGS',35],['BACK',90]]); assert(!K.plan(v[1],T).started,'다니엘 차는 따로');
assert.deepEqual(J(K.autoStep(v[0],K.PLACES.CORAL_SPRINGS,T+M)),{kind:'arrive',stop:'CORAL_SPRINGS'}); assert.equal(K.autoStep(v[0],K.PLACES.HOLLYWOOD,T+M),null,'헐리우드는 DJ 동선이 아님');
const d={...v[1],leave:{OUT:{at:T},HOLLYWOOD:{at:T+30*M}},arrive:{HOLLYWOOD:{at:T+16*M}}}; assert.equal(K.plan(d,T+30*M).next.stop,'PEMBROKE_PINES');
let u=K.etaPatch(d,15,T+40*M,'x'); assert.equal((K.plan({...d,late:u.late},T+40*M).stops[1].eta-T)/M,55); u=K.etaPatch(v[0],20,T+5*M,'x'); assert.equal((K.plan({...v[0],late:u.late},T+5*M).stops[0].eta-T)/M,25);
d.leave.PEMBROKE_PINES={at:T+70*M}; d.arrive.PEMBROKE_PINES={at:T+60*M}; assert.equal(K.plan(d,T+71*M).next.stop,'BACK'); assert.deepEqual(Object.keys(K.clearFrom(d,'arrive/PEMBROKE_PINES')).sort(),['arrive/PEMBROKE_PINES','late','leave/PEMBROKE_PINES']);
assert.equal(K.cars({},'2026-12-26').length,1,'다음 날은 평소처럼 한 대'); assert.deepEqual(J(K.routeOf({})),J(K.STOPS)); 
{ const D='2026-12-25', by=n=>({name:n,by:n}), V=db=>J(K.cars(db,D)).map(c=>[c.id,c.name,c.route,!!(c.leave||{}).OUT,(c.pos||{}).lat||0]);
  const DR='CORAL_SPRINGS,BACK', DN='HOLLYWOOD,PEMBROKE_PINES,BACK', o={leave:{OUT:{at:T}}};
  assert.deepEqual(V({...o,driver:by('DANIEL BANOS'),pos:{lat:9,at:5},route:DR}),[['d','DJ',DR,true,0],['a','Daniel Banos',DN,true,9]],'다니엘이 첫 차 자리를 차지해도 사장님 차는 따로');
  assert.deepEqual(V({...o,driver:by('DANIEL BANOS'),pos:{lat:9,at:5},cars:{d:{pos:{lat:3,at:6},leave:{CORAL_SPRINGS:{at:T}}}}}),[['d','DJ',DR,true,3],['a','Daniel Banos',DN,true,9]]);
  assert.deepEqual(V({...o,driver:by('DANIEL BANOS'),pos:{lat:9,at:5},cars:{b:{driver:by('DJ'),route:DN,pos:{lat:3,at:6}}}}),[['b','DJ',DR,true,3],['a','Daniel Banos',DN,true,9]],'사장님이 다른 칸을 눌렀어도 사장님 동선');
  assert.deepEqual(V({...o,driver:by('DJ'),pos:{lat:3,at:5},cars:{b:{driver:by('Daniel Banos'),...o,pos:{lat:9,at:6}}}}),[['a','DJ',DR,true,3],['b','Daniel Banos',DN,true,9]]);
  assert.deepEqual(V({...o,driver:by('DANIEL BANOS'),pos:{lat:8,at:5},cars:{b:{driver:by('DANIEL BANOS'),...o,pos:{lat:9,at:6}}}}),[['d','DJ',DR,true,0],['b','Daniel Banos',DN,true,9]],'다니엘이 두 칸이면 최근 것'); }
{ const P=K.PLACES,mid=(a,b,f)=>({lat:P[a].lat+(P[b].lat-P[a].lat)*f,lng:P[a].lng+(P[b].lng-P[a].lng)*f}), a={id:'a',leave:{OUT:{at:T}}}, z={id:'b',route:'PEMBROKE_PINES,BACK',leave:{OUT:{at:T}}};
  assert.equal(K.autoRoute(a,P.OUT,mid('OUT','CORAL_SPRINGS',.4),[a,z],T+9*M),'CORAL_SPRINGS,HOLLYWOOD,PEMBROKE_PINES,BACK','코럴 쪽으로 가면 코럴 먼저');
  assert.equal(K.autoRoute(a,P.OUT,mid('OUT','CORAL_SPRINGS',.05),[a],T),null,'조금 움직인 것으로는 안 바꿈'); assert.equal(K.autoRoute(a,P.OUT,mid('OUT','HOLLYWOOD',.7),[a],T),null);
  assert.equal(K.autoRoute(v[0],P.CORAL_SPRINGS,mid('CORAL_SPRINGS','BACK',.5),v,T),null,'다니엘 차 매장은 가져오지 않음');
  const back={id:'a',route:'CORAL_SPRINGS,BACK',leave:{OUT:{at:T},CORAL_SPRINGS:{at:T}},arrive:{CORAL_SPRINGS:{at:T}}}; assert.equal(K.autoRoute(back,P.CORAL_SPRINGS,mid('CORAL_SPRINGS','BACK',.6),[back],T),null,'돌아오는 길은 그대로');
  assert.equal(K.freeRoute([v[0]],T),'HOLLYWOOD,PEMBROKE_PINES,BACK'); }
console.log('🎉 전부 통과');
