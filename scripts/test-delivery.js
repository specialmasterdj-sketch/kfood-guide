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
let p=K.plan({},T); assert.deepEqual(J(p.next),{kind:'leave',stop:'OUT'}); assert.deepEqual(J(e(p)),[0,0,0,0]);
let t={leave:{OUT:{at:T}}}; p=K.plan(t,T); assert.deepEqual(J(e(p)),[16,66,121,176]); assert.equal(p.next.stop,'HOLLYWOOD');
p=K.plan({...t,late:10},T); assert.deepEqual(J(e(p)),[26,76,131,186]);
p=K.plan(t,T+40*M); assert.deepEqual(J(e(p)),[40,90,145,200],'늦으면 뒤도 밀림');
t.arrive={HOLLYWOOD:{at:T+18*M}}; p=K.plan(t,T+20*M); assert.deepEqual(J(e(p)),[0,68,123,178]); assert.deepEqual(J(p.next),{kind:'leave',stop:'HOLLYWOOD'});
t.leave.HOLLYWOOD={at:T+30*M}; p=K.plan(t,T+31*M); assert.deepEqual(J(e(p)),[0,60,115,170]); assert.equal(K.lastStep(t).stop,'HOLLYWOOD');
t.arrive.PEMBROKE_PINES={at:T+60*M}; t.leave.PEMBROKE_PINES={at:T+70*M}; t.arrive.CORAL_SPRINGS={at:T+100*M}; p=K.plan(t,T+101*M); assert.deepEqual(J(p.next),{kind:'leave',stop:'CORAL_SPRINGS'}); t.leave.CORAL_SPRINGS={at:T+110*M}; p=K.plan(t,T+111*M); assert.equal(e(p)[3],145,'라스올라스 복귀 35분'); assert.equal(p.next.stop,'BACK'); t.arrive.BACK={at:T+146*M}; p=K.plan(t,T+147*M); assert(p.done&&!p.next);
assert.equal(K.dayKey(Date.parse('2026-12-23T03:00:00Z')),'2026-12-22','뉴욕 날짜');
assert(!K.canDrive()); assert(K.canDrive({name:'DJ',role:'OWNER'})); assert(K.canDrive({name:'x',role:'MANAGER',branch:'LASOLAS'})); assert(!K.canDrive({name:'x',role:'MANAGER',branch:'MIAMI'}));
assert(!K.isTalk({text:'🚚 [발송완료] x'})); assert(K.isTalk({text:'hola'})); assert(!K.isTalk({text:'x',deleted:true})); assert(K.isTalk({text:'',photos:['u']}));
(async()=>{
 assert.equal(await K.alertOwner('🙋 test'),true); { const dr=calls.filter(x=>x[1].includes('dm__ANA_R__GERARDO_RUFILES')); assert.equal(calls.length,4); assert.equal(dr.length,2,'전담 기사에게도 한 줄'); assert.deepEqual(dr[0][2].members,['Ana R.','Gerardo Rufiles']); assert.equal(dr[1][2].text,'🙋 test'); calls=calls.filter(x=>!dr.includes(x)); } assert.equal(calls[0][1],'chat/rooms/dm__ANA_R__DJ'); assert.deepEqual(calls[0][2].members,['Ana R.','DJ']); assert(calls[1][1].startsWith('chat/messages/dm__ANA_R__DJ/m')); assert.equal(calls[1][2].text,'🙋 test');
 calls=[]; rooms['chat/rooms/dm__ANA_R__DJ']={name:'x'}; await K.alertOwner('b'); calls=calls.filter(x=>x[1].includes('__DJ')); assert(!('members' in calls[0][2]),'있던 방은 그대로');
 calls=[]; await K.say('hi',true); assert(calls[0][1].startsWith('chat/messages/dispatch_log/')&&calls[0][2].text==='🙋 hi');
 fail=true; assert.equal(await K.alertOwner('c'),false,'실패를 숨기지 않음'); fail=false;
 calls=[]; who={name:'DJ',role:'OWNER'}; assert.equal(await K.alertOwner('d'),true); assert(calls.length===2&&calls.every(x=>x[1].includes('dm__DJ__GERARDO_RUFILES')),'사장님 글은 전담 기사에게만');
 calls=[]; who={name:'Gerardo Rufiles',role:'SUPERVISOR',branch:'LASOLAS'}; assert(K.canDrive(),'라스올라스 수퍼바이저 = 배송 버튼'); await K.alertOwner('e'); assert(calls.length===2&&calls.every(x=>x[1].includes('dm__DJ__GERARDO_RUFILES')),'전담 기사 글은 사장님께만');
 { const t2={leave:{OUT:{at:T}},arrive:{HOLLYWOOD:{at:T+20*M}}}; let u=K.etaPatch(t2,15,T+30*M,'DJ'); assert.equal(u['leave/HOLLYWOOD'].at,T+30*M); assert.equal(u.late,-15); let t3={...t2,late:u.late,leave:{...t2.leave,HOLLYWOOD:{at:T+30*M}}}; assert.equal(K.plan(t3,T+31*M).stops[1].eta,T+45*M,'출발하고 15분 뒤'); u=K.etaPatch(t3,20,T+40*M,'DJ'); assert.deepEqual(J(u),{late:0.1}); assert.equal(Math.round((K.plan({...t3,late:u.late},T+40*M).stops[1].eta-T)/M),60); assert.equal(K.etaPatch({},15,T,'x'),null);
  const P=K.PLACES; t3.late=0; t3.pos={...P.PEMBROKE_PINES,at:T+35*M}; assert.equal(K.plan(t3,T+35*M).stops[1].eta,T+35*M); t3.pos={...P.HOLLYWOOD,at:T+35*M}; assert.equal(K.plan(t3,T+35*M).stops[1].eta,T+65*M,'위치로 계산');
  assert.deepEqual(J(K.autoStep(t3,P.PEMBROKE_PINES,T+50*M)),{kind:'arrive',stop:'PEMBROKE_PINES'}); assert.equal(K.autoStep(t3,P.HOLLYWOOD,T+50*M),null); assert.equal(K.autoStep(t2,P.HOLLYWOOD,T+25*M),null); assert.equal(K.autoStep(t2,P.PEMBROKE_PINES,T+25*M).kind,'leave'); assert.equal(K.autoStep({},P.HOLLYWOOD,T),null);
  const z=Date.parse('2026-12-22T15:41:10Z'); assert.equal(K.atTime(z,'10:35'),z-6*M); assert.equal(K.atTime(z,'1:05 pm'),z+144*M); assert.equal(K.atTime(z,'abc'),0); assert.equal(K.atTime(z,'25:00'),0); }
 who={name:'DJ',role:'OWNER'}; calls=[]; assert.equal(await K.dm('Ana R.','❌ x','delivery_answer'),true); assert.equal(calls[0][1],'chat/rooms/dm__ANA_R__DJ','답장은 요청한 사람 1:1'); assert.equal(calls[1][2].text,'❌ x'); assert(calls[2][1].startsWith('inventory/notify/ANA_R/m'),'요청한 사람에게 알림'); assert.equal(calls[2][2].text,'❌ x'); assert.equal(calls[2][2].from,'DJ'); calls=[]; await K.dm('Ana R.','y','delivery_need'); assert.equal(calls.length,2,'답이 아닌 글은 알림 없음');
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','km-truck.js'),'utf8').replace('typeof document === \'undefined\'','true').replace(/KMDelivery/g,'window.KMDelivery'),c); const Q=c.window.KMTruck, at=z=>Date.parse(z);
 assert.equal(Q.nextTruck(at('2026-12-22T14:29:00Z')),'2026-12-22','9:29 = 오늘 차'); assert.equal(Q.nextTruck(at('2026-12-22T16:30:00Z')),'2026-12-22','배송 중 = 오늘'); assert.equal(Q.nextTruck(at('2026-12-22T16:30:00Z'),true),'2026-12-23','복귀하면 다음 차'); assert.equal(Q.nextTruck(at('2026-12-22T20:00:00Z')),'2026-12-23','오후 3시부터 다음 차'); assert.equal(Q.nextTruck(at('2027-01-01T03:00:00Z')),'2027-01-01'); assert.equal(Q.nextTruck(at('2026-07-01T13:29:00Z')),'2026-07-01','여름 시간');
 const db={'2026-12-20':{a:{item:'a',st:'pick',at:1}},'2026-12-21':{b:{item:'b',at:1},c:{item:'c',at:2,st:'order'}},'2026-12-22':{d:{item:'d',at:3,del:{by:'x'}}},'2026-12-23':{e:{item:'e',at:4,st:'none'}}};
 assert.deepEqual(J(Q.showDays(db,at('2026-12-22T15:00:00Z'))),['2026-12-21','2026-12-23'],'답 안 한 지난 요청은 계속 보임'); assert.deepEqual(J(Q.toOrder(db)).map(x=>x.id),['c']); assert.equal(Q.SHOPS.at(-1),'MIAMI');
 { const n=at('2026-12-22T15:00:00Z'), k=n-60000, U=['https://firebasestorage.googleapis.com/a','https://firebasestorage.googleapis.com/b'], tk=[{sender:'M',senderBranch:'LASOLAS',senderRole:'SUPERVISOR',text:'need these',photos:U,ts:k},{sender:'DJ',senderBranch:'MIAMI',senderRole:'OWNER',text:'x',ts:k}]; let w=Q.withTalk({},tk,n), v=Object.values(w['2026-12-22']); assert.equal(v.length,2,'사진마다 한 줄, 사장님 글 제외'); assert.equal(v[0].branch,'LAS OLAS'); w=Q.withTalk({'2026-12-22':{['c'+k]:{item:'x',st:'pick',at:k}}},tk,n); assert.equal(w['2026-12-22']['c'+k].st,'pick','답한 것은 그대로'); assert.equal(Object.keys(w['2026-12-22']).length,2); }
 { const E=c.window.KMTruck.editPatch, x={item:'Beef',ko:'소고기',qty:6,unit:'EA',by:'Ana R.',st:'pick',ansBy:'DJ',seenBy:'DJ'};
  assert.equal(E(x,{item:' Beef ',qty:'6',unit:'EA'},'Ana R.',9),null,'바뀐 것 없음'); assert.equal(E(x,{item:'소고기',qty:'6',unit:'EA'},'Ana R.',9),null); assert.equal(E(x,{item:' ',qty:'6'},'Ana R.',9),null);
  let p=J(E(x,{item:'소고기',qty:'10',unit:'BOX'},'ana r.',9)); assert.equal(p.qty,10); assert.equal(p.unit,'BOX'); assert(!('item' in p)); assert.equal(p.ed.was,'x6'); assert.equal(p.st,null,'답한 뒤 고치면 다시 답할 것'); assert.equal(p.seenBy,null);
  p=J(E(x,{item:'Pork',qty:'6',unit:'EA'},'DJ',9)); assert.equal(p.item,'Pork'); assert.equal(p.ko,null); assert.equal(p.ed.was,'Beef x6'); assert(!('st' in p),'사장님이 고치면 답은 그대로'); assert(!c.window.KMTruck.same('','')); }
 { vm.runInContext(fs.readFileSync(path.join(__dirname,'..','km-pos-price.js'),'utf8'),c); const Q=c.window.KMPos, R=(NAME,PRICE,CODE,CATEGORY='GROCERY')=>({NAME,PRICE,CODE,CATEGORY,FULL_BARCODE:'',COST:1.23});
  assert.equal(Q.unit(R('GROUND BEEF',6.99,'9914','MEAT (F)')),'LB'); assert.equal(Q.unit(R('YUCA/LB',1,'1211')),'LB'); assert.equal(Q.unit(R('APPLE (FUJI) /EA',.99,'1','FRUITS (F)')),'EA'); assert.equal(Q.unit(R('ASSORTED PORK SET',6.99,'9001','MEAT (F)')),'EA'); assert.equal(Q.unit(R('SY BULDAK 5PK',8.99,'192')),'EA');
  const x=R('A',8.99,'1'),y=R('A',9.99,'2'); assert.deepEqual(J(Q.pick([x,y],null)),{many:[8.99,9.99]},'가격이 여러 개면 고르지 않는다'); assert.deepEqual(J(Q.pick([x,y],y)),{p:9.99,u:'EA',c:'2'}); assert.equal(Q.pick([R('A',0,'3')],null),null); assert(!JSON.stringify(Q.pick([x],null)).includes('1.23'),'원가는 나오지 않는다');
  const ix=Q.build([x,R('B',0,'9'),y],{A:'2'}); assert.deepEqual(J(ix),{[Q.key(' a ')]:'*2,0'}); }
 { const K=c.window.KMDelivery, N=Date.parse('2026-12-22T16:10:00Z'), M=60000, T={leave:{OUT:{at:N-80*M},HOLLYWOOD:{at:N-27*M},PEMBROKE_PINES:{at:N-M},CORAL_SPRINGS:{at:N-M}},arrive:{HOLLYWOOD:{at:N-29*M},PEMBROKE_PINES:{at:N-3*M},CORAL_SPRINGS:{at:N-M}},pos:{at:N,lat:26.00611,lng:-80.29782}};
  assert.deepEqual(J(K.setTime(T,'arrive/PEMBROKE_PINES',N-9*M,N,'DJ')),{'arrive/PEMBROKE_PINES/at':N-9*M}); assert.deepEqual(J(K.clearFrom(T,'leave/PEMBROKE_PINES')),{late:null,'leave/PEMBROKE_PINES':null,'arrive/CORAL_SPRINGS':null,'leave/CORAL_SPRINGS':null});
  const u=J(K.setTime(T,'arrive/CORAL_SPRINGS',N+40*M,N,'DJ')), t2=JSON.parse(JSON.stringify(T)); delete t2.arrive.CORAL_SPRINGS; delete t2.leave.CORAL_SPRINGS; t2.late=u.late; assert.equal(u['arrive/CORAL_SPRINGS'],null); assert(Math.abs(K.plan(t2,N).stops[2].eta-(N+40*M))<M,'앞으로의 시각 = 예상 도착');
  assert.equal(K.setTime(T,'leave/OUT',N+9*M,N,'DJ'),null); const f=JSON.parse(JSON.stringify(T)); delete f.leave.CORAL_SPRINGS; assert.equal(K.autoStep(f,f.pos,N),null,'29km 밖이면 코럴 출발로 적지 않음'); }
 { const now=Date.parse('2026-12-22T16:00:00Z'), q=(branch,st,x={})=>({item:'a',branch,at:1,...(st?{st}:{}),...x}), all={'2026-12-21':{a:q('MIAMI','pick'),b:q('MIAMI')},'2026-12-22':{c:q('MIAMI','none'),d:q('MIAMI'),e:q('LAS OLAS'),f:q('MIAMI','',{del:{by:'x'}})}};
  assert.deepEqual(J(c.window.KMTruck.count(all,'MIAMI',now)),{n:3,wait:2},'오늘 전부 + 지난 날은 답 안 한 것만, 지운 것 제외'); assert.deepEqual(J(c.window.KMTruck.count(all,'HOLLYWOOD',now)),{n:0,wait:0}); }
 { vm.runInContext(fs.readFileSync(path.join(__dirname,'..','km-truck-inv.js'),'utf8').replace('typeof document === \'undefined\'','true'),c); const I=c.window.KMInv, L=(n,qty,unit='EA')=>({n,qty,unit});
  const vs=[{no:'A',date:'2026-12-22',from:'LAS OLAS',to:'HOLLYWOOD',driver:'DJ',lines:[L('Kimchi',2.1),L('kimchi ',1.2),L('Kimchi',3,'BOX')]},{no:'B',from:'LAS OLAS',to:'HOLLYWOOD',void:{by:'x'},lines:[L('Kimchi',99)]},{no:'C',date:'d',from:'HOLLYWOOD',to:'LAS OLAS',driver:'=x',lines:[L('Kimchi',5)]}];
  assert.deepEqual(J(I.sum(vs)).map(r=>[r.from,r.qty,r.unit]),[['HOLLYWOOD',5,'EA'],['LAS OLAS',3,'BOX'],['LAS OLAS',3.3,'EA']],'방향·단위별 합계, 취소 제외');
  const ok={from:'LAS OLAS',to:'MIAMI',driver:'DJ',lines:[L('a',1)]}; assert.equal(I.check(ok),''); assert.equal(I.check({...ok,to:'LAS OLAS'}),'same'); assert.equal(I.check({...ok,lines:[]}),'empty'); assert.equal(I.check({...ok,lines:[L('a','')]}),'qty'); assert.equal(I.check({...ok,lines:[L(' ',1)]}),'name');
  const P=(n,qty,p,unit='EA')=>({n,qty,unit,p}), pv=[{no:'1',at:1,from:'LAS OLAS',to:'HOLLYWOOD',lines:[P('Kimchi',3,1.15),P('Beef',2.5,4),L('Tofu',1)]},{no:'2',at:2,from:'HOLLYWOOD',to:'LAS OLAS',lines:[P('kimchi',10,2)]},{no:'3',at:3,from:'LAS OLAS',to:'HOLLYWOOD',void:{},lines:[P('Kimchi',1,999)]}];
  assert.deepEqual(J(I.net(pv)),[{a:'HOLLYWOOD',b:'LAS OLAS',ab:20,ba:13.45,noP:1,net:6.55,owe:'LAS OLAS',pay:'HOLLYWOOD'}],'서로 보낸 금액 상계, 취소 제외, 받은 쪽이 준다');
  assert.equal(I.last(pv,' KIMCHI','EA'),2); assert.equal(I.last(pv,'Kimchi','BOX'),''); assert.equal(I.total([P('x',1.1,1.1)]),1.21); assert.equal(I.price('$1,234.50'),'1234.50'); assert.equal(I.price('1,5'),'1.5'); assert.equal(I.usd(1234567.5),'$1,234,567.50'); assert.equal(I.check({...ok,lines:[P('a',1,'abc')]}),'price'); assert.equal(I.check({...ok,lines:[P('a',1,'')]}),'');
  assert.equal(J(I.sum(pv)).find(r=>r.n==='Kimchi').amt,3.45); assert(I.csv(pv).includes('"EA",1.15,3.45'));
  assert.equal(I.newNo('2026-12-22','PEMBROKE PINES',['SD-261222-PP-1']),'SD-261222-PP-2'); const x=I.csv(vs); assert(!x.includes('99')&&x.includes('"\'=x"')&&x.split('\r\n').length===5); }
 { const Q=c.window.KMPos, J=x=>JSON.parse(JSON.stringify(x));
  assert.deepEqual(J(Q.codes('8935360700715')),['8935360700715','893536070071']); assert.deepEqual(J(Q.codes('0049000055436')),['049000055436','04900005543','0049000055436','4900005543']); assert(J(Q.codes('18935360700712')).includes('8935360700715')); assert(J(Q.codes('04252614')).includes('042100005264'));
  assert.deepEqual(J(Q.scale('207087105995')),{c:'7087',t:5.99}); assert.equal(Q.scale('209914512345').t,12.34); assert.equal(Q.scale('209914123455').t,123.45); assert.equal(Q.scale('8935360700715'),null);
  assert.deepEqual(J(Q.buildCodes([{NAME:'A',CODE:'9914'},{NAME:'B',CODE:'X1'},{NAME:'C',CODE:'8935360700715'}])),{9914:0,'8935360700715':2}); }
 console.log('🎉 전부 통과');
})().catch(x=>{console.error(x);process.exit(1);});
