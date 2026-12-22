// 📅 지점간 배송 월별 캘린더 (2026-12-22 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'), J=x=>JSON.parse(JSON.stringify(x));
const c={window:{}}; vm.createContext(c); vm.runInContext(rd('km-truck-cal.js'),c); const K=c.window.KMCal;
assert.equal(K.addMonth('2026-12',1),'2027-01'); assert.equal(K.addMonth('2027-01',-1),'2026-12'); assert.equal(K.daysIn('2028-02').length,29); assert.equal(K.firstDow('2026-12'),2,'12/1 = 화요일');
assert.equal(K.pushKey(1793321150827),'-P59GH_f','실제 주문 번호와 같은 앞자리');
const dk=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'}), at=z=>Date.parse(z);
const r=J(K.collect('2026-12',
 {'2026-12-22':{a:{item:'Kimchi',branch:'MIAMI',qty:2,at:at('2026-12-22T15:00:00Z'),st:'pick'},b:{item:'x',branch:'MIAMI',del:{by:'z'}}},'2027-01-02':{c:{item:'y',branch:'MIAMI'}}},
 {o1:{item:'Beef',branch:'CORAL_SPRINGS',at:at('2026-12-06T03:00:00Z'),status:'sent',photoCount:1},o2:{item:'n',branch:'MIAMI',at:at('2027-01-01T06:00:00Z')}},
 {_items:{},r1:{hub:true,name:'Tofu',status:'ordered',wants:{PEMBROKE_PINES:{qty:3,at:'2026-12-11'},HOLLYWOOD:{qty:0,at:'2026-12-11'}}},r2:{wants:{MIAMI:{qty:1,at:'2026-12-11'}}},r3:{hub:true,name:'Z',status:'done',received:{MIAMI:1},wants:{MIAMI:{qty:1,at:'2026-12-11'}}}},{},dk));
assert.deepEqual(Object.keys(r).sort(),['2026-12-05','2026-12-11','2026-12-22'],'뉴욕 날짜, 다른 달 제외');
assert.deepEqual(r['2026-12-22'].map(x=>x.id),['a'],'지운 요청 제외'); assert.equal(r['2026-12-05'][0].branch,'CORAL SPRINGS');
assert.deepEqual(r['2026-12-11'].map(x=>[x.branch,x.st]),[['PEMBROKE PINES','ordered'],['MIAMI','received']]);
assert(!('t' in K.slim({a:{item:'q',t:'data:',branch:'MIAMI'}}).a),'사진은 폰에 남기지 않음');
{ c.KMDelivery={isTalk:m=>!m.deleted&&!!(m.text||m.photos),dayKey:dk}; vm.runInContext(rd('km-truck.js').replace("typeof document === 'undefined'",'true'),c); const T=c.window.KMTruck, p=(ts,text,x={})=>({ts:at(ts),text,sender:'Ana',senderBranch:'LASOLAS',senderRole:'MANAGER',...x});
 const ps=T.roomPosts('supply_req',{a:p('2026-12-21T21:30:00Z','need bags'),b:p('2026-12-21T21:31:00Z','auto',{meta:{kind:'oos_scan'}}),c:p('2026-12-21T21:32:00Z','ok',{sender:'DJ',senderRole:'OWNER'}),d:p('2026-12-21T21:33:00Z','x',{deleted:true}),e:p('2026-05-03T15:00:00Z','old')});
 const all=T.withTalk({},ps,0); let g=J(K.collect('2026-12',all,{},{},{},dk)); assert.deepEqual(Object.keys(g),['2026-12-21'],'오후 4:30 글도 올린 날 칸'); assert.equal(g['2026-12-21'].length,1,'자동 글·사장님 글·지운 글 제외'); assert.equal(g['2026-12-21'][0].branch,'LAS OLAS'); assert.equal(g['2026-12-21'][0].rm,'supply_req');
 assert.equal(J(K.collect('2026-05',all,{},{},{},dk))['2026-05-03'].length,1,'옛 글도 보인다');
 const id='c'+ps[0].ts, saved={'2026-12-22':{[id]:{item:'need bags',branch:'LAS OLAS',at:ps[0].ts,st:'pick'}}}; g=J(K.collect('2026-12',T.withTalk(saved,ps,0),{},{},{},dk)); assert.deepEqual(g['2026-12-21'].map(x=>x.st),['pick'],'답한 글이 두 번 나오지 않음');
 saved['2026-12-22'][id].del={by:'x'}; assert.deepEqual(J(K.collect('2026-12',T.withTalk(saved,ps,0),{},{},{},dk)),{},'지운 글은 되살아나지 않음');
 assert.equal(T.count(T.withTalk({},ps,at('2026-12-22T14:00:00Z')),'LAS OLAS',at('2026-12-22T14:00:00Z')).n,1,'지점 칸에도 들어온다'); }
const h=rd('dispatch-lasolas.html'); assert(h.indexOf('id="calBox"')>h.indexOf('id="secTalk"'),'맨 아래'); assert(/startAt, endAt \};/.test(h)); assert(!/window\.calBox/.test(rd('km-truck-cal.js')));
console.log('✅ delivery calendar');
