// 🚚 지점간 배송: 실었음(매장별)·되돌리기·동선·도착 시간·사장님 알림·채팅 (2026-12-22 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'..','km-delivery.js'),'utf8');
let who={name:'Ana R.',branch:'PEMBROKE_PINES',role:'STAFF'},calls=[],rooms={},fail=false;
const c={window:{},console:{warn(){}},localStorage:{getItem:()=>JSON.stringify(who)},Date,Math,JSON,Promise,
 fetch:async(u,o)=>{ if(fail) return {ok:false,status:401}; const p=u.split('.com/')[1].replace('.json',''); if(o&&o.method){calls.push([o.method,p,JSON.parse(o.body)]);return{ok:true};} return{ok:true,json:async()=>rooms[p]||null}; }};
vm.createContext(c); vm.runInContext(src,c); const K=c.window.KMDelivery, J=x=>JSON.parse(JSON.stringify(x));
const apply=(db,u)=>{ db=J(db); for(const k in u){ const p=k.split('/'); let n=db; for(const x of p.slice(0,-1)) n=n[x]=n[x]||{}; if(u[k]===null) delete n[p.at(-1)]; else n[p.at(-1)]=J(u[k]); } return db; };
const db0={r:{hub:true,name:'A',itemKey:'k',status:'open',wants:{HOLLYWOOD:{qty:2},PEMBROKE_PINES:{qty:3}},confirmed:{HOLLYWOOD:{by:'DJ'}}}};
let d=apply(db0,K.loadPatch('r',db0.r,'HOLLYWOOD',1000,'DJ',7));
assert.deepEqual(d.r.wants,{PEMBROKE_PINES:{qty:3}}); assert.equal(d.r.status,'open','다른 매장은 그대로');
assert.equal(d.s1000_7.status,'shipping'); assert.deepEqual(d.s1000_7.wants,{HOLLYWOOD:{qty:2}}); assert.equal(d.s1000_7.hub,true);
assert.deepEqual(apply(d,K.unloadPatch('s1000_7',d.s1000_7,'HOLLYWOOD',d.r)),db0,'되돌리면 원래대로');
let l=apply(d,K.loadPatch('r',d.r,'PEMBROKE_PINES',2000,'DJ',8)); assert.equal(l.r.status,'shipping'); assert.equal(Object.keys(l).length,2);
assert.equal(apply(l,K.unloadPatch('r',l.r,'PEMBROKE_PINES',null)).r.status,'open');
let m=apply(d,{'r/wants/HOLLYWOOD':{qty:9}}); let z=apply(m,K.unloadPatch('s1000_7',m.s1000_7,'HOLLYWOOD',m.r)); assert.equal(z.r.wants.HOLLYWOOD.qty,9,'새 요청을 덮지 않음'); assert.equal(z.s1000_7.status,'open');
assert.equal(K.loadPatch('r',l.r,'PEMBROKE_PINES',1,'x',1),null,'두 번 눌러도 한 번'); assert.equal(K.loadPatch('r',null,'HOLLYWOOD',1,'x',1),null);
assert.equal(K.unloadPatch('x',{status:'shipping',wants:{HOLLYWOOD:{qty:1}}},'HOLLYWOOD'),null,'Route 화면에서 보낸 것은 안 건드림');
const M=60000,T=1.8e12,e=p=>p.stops.map(s=>s.eta?Math.round((s.eta-T)/M):0);
let p=K.plan({},T); assert.deepEqual(J(p.next),{kind:'leave',stop:'OUT'}); assert.deepEqual(J(e(p)),[0,0,0]);
let t={leave:{OUT:{at:T}}}; p=K.plan(t,T); assert.deepEqual(J(e(p)),[16,66,121]); assert.equal(p.next.stop,'HOLLYWOOD');
p=K.plan({...t,late:10},T); assert.deepEqual(J(e(p)),[26,76,131]);
p=K.plan(t,T+40*M); assert.deepEqual(J(e(p)),[40,90,145],'늦으면 뒤도 밀림');
t.arrive={HOLLYWOOD:{at:T+18*M}}; p=K.plan(t,T+20*M); assert.deepEqual(J(e(p)),[0,68,123]); assert.deepEqual(J(p.next),{kind:'leave',stop:'HOLLYWOOD'});
t.leave.HOLLYWOOD={at:T+30*M}; p=K.plan(t,T+31*M); assert.deepEqual(J(e(p)),[0,60,115]); assert.equal(K.lastStep(t).stop,'HOLLYWOOD');
t.arrive.PEMBROKE_PINES={at:T+60*M}; t.leave.PEMBROKE_PINES={at:T+70*M}; t.arrive.CORAL_SPRINGS={at:T+100*M}; p=K.plan(t,T+101*M); assert(p.done&&!p.next);
assert.equal(K.dayKey(Date.parse('2026-12-23T03:00:00Z')),'2026-12-22','뉴욕 날짜');
assert(!K.canDrive()); assert(K.canDrive({name:'DJ',role:'OWNER'})); assert(K.canDrive({name:'x',role:'MANAGER',branch:'LASOLAS'})); assert(!K.canDrive({name:'x',role:'MANAGER',branch:'MIAMI'}));
assert(!K.isTalk({text:'🚚 [발송완료] x'})); assert(K.isTalk({text:'hola'})); assert(!K.isTalk({text:'x',deleted:true}));
(async()=>{
 assert.equal(await K.alertOwner('🙋 test'),true); assert.equal(calls[0][1],'chat/rooms/dm__ANA_R__DJ'); assert.deepEqual(calls[0][2].members,['Ana R.','DJ']); assert(calls[1][1].startsWith('chat/messages/dm__ANA_R__DJ/m')); assert.equal(calls[1][2].text,'🙋 test');
 calls=[]; rooms['chat/rooms/dm__ANA_R__DJ']={name:'x'}; await K.alertOwner('b'); assert(!('members' in calls[0][2]),'있던 방은 그대로');
 calls=[]; await K.say('hi',true); assert(calls[0][1].startsWith('chat/messages/dispatch_log/')&&calls[0][2].text==='🙋 hi');
 fail=true; assert.equal(await K.alertOwner('c'),false,'실패를 숨기지 않음'); fail=false;
 calls=[]; who={name:'DJ',role:'OWNER'}; assert.equal(await K.alertOwner('d'),true); assert.equal(calls.length,0,'사장님 자신에게는 안 보냄');
 console.log('🎉 전부 통과');
})().catch(x=>{console.error(x);process.exit(1);});
