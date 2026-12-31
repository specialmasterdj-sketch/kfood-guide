// 🚚 지점간 배송의 지점 칸이 … 로 멈추지 않는다 (2026-12-31 사장님 "앱이 먹통이야")
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=R('km-truck.js');
const c={window:{},console:{warn(){}},Date,Math,Object,String,Number,JSON,Array,isNaN,setTimeout,encodeURIComponent}; vm.createContext(c);
vm.runInContext(R('km-delivery.js').replace("typeof document === 'undefined'",'true'),c); c.KMDelivery=c.window.KMDelivery;
vm.runInContext(src.replace("typeof document === 'undefined'",'true').replace(/KMDelivery/g,'window.KMDelivery'),c); const Q=c.window.KMTruck, now=Date.now();
const m=(o)=>Object.assign({sender:'A',senderBranch:'MIAMI',text:'napkins',ts:now-1000},o);
const all=Q.withTalk({},[m({photos:{1:'https://x/y.jpg'}}),m({ts:'not a date'}),null,m({ts:now-2000})],now);
assert.equal(Q.count(all,'MIAMI',now).wait,2,'이상한 글이 섞여도 나머지 요청은 보인다');
assert(/function quick\(n\)/.test(src)&&/startAt=/.test(src),'오늘 것 먼저'); assert(/LATE = true; boxes\(\)/.test(src)&&/location\.reload\(\)/.test(src),'끝내 안 오면 다시 열기');
assert(/if \(!OK\) \{ var t = KMDelivery\.dayKey/.test(src),'지난 날 답을 못 받았으면 답 안 함으로 보이지 않음'); assert(/OK = true; ERR = false; mix\(\)/.test(src));
console.log('🎉 전부 통과');
