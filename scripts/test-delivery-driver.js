// 🚚 전담 기사: 배송 화면으로 바로 · 위치 켜기 · 라스올라스를 벗어나면 자동 출발 (2026-12-28 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const drv=/DRIVER = '([^']+)'/.exec(rd('km-delivery.js'))[1]; assert(rd('tasks.html').includes("=== '"+drv.toUpperCase()+"'"),'tasks.html 이름 = DRIVER');
const mk=(o={})=>{ const ls={'chat.me':JSON.stringify({name:o.name||drv,role:'SUPERVISOR',branch:'LASOLAS'}),...(o.ls||{})}, st={calls:[],box:{innerHTML:'',addEventListener(){}},w:null};
 const store=m=>({getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]}});
 const c={window:{},document:{getElementById:()=>st.box},localStorage:store(ls),sessionStorage:store({}),navigator:{geolocation:{watchPosition:f=>{st.w=f;return 1},clearWatch(){st.w=null}}},setInterval(){},setTimeout(){},console,Date,Math,JSON,Promise,
  L3:(k,e)=>e,esc:s=>s,stopNm:s=>s,clock:()=>'10:41',meName:()=>o.name||drv,CARS:o.cars||[{id:'a'}],TRIP_DAY:'x',FB:{},truckGps:(v,id)=>st.calls.push(['gps',v,id]),truckJoin:()=>st.calls.push(['join'])};
 c.isMine=x=>!!x.driver&&x.driver.by===c.meName(); c.myCar=()=>c.CARS.filter(c.isMine)[0]||null;
 vm.createContext(c); vm.runInContext(rd('km-delivery.js'),c); c.KMDelivery=c.window.KMDelivery; vm.runInContext(rd('km-driver.js'),c); st.ls=ls; st.K=c.KMDelivery; st.d=c.window.KMDriver; return st; };
let s=mk(); assert(/Turn on my location/.test(s.box.innerHTML)&&!s.w,'누르기 전에는 위치를 안 읽음');
s=mk({name:'Ana R.'}); assert.equal(s.box.innerHTML,'','다른 직원에게는 안 보임');
s=mk({ls:{'km.driver.ready':'1'}}); assert(/Leave Las Olas/.test(s.box.innerHTML)&&s.w);
const P=s.K.PLACES, at=(p,a=20)=>s.w({coords:{latitude:p.lat,longitude:p.lng,accuracy:a}});
at(P.HOLLYWOOD); assert.equal(s.calls.length,0,'집·다른 곳에서 열어도 출발로 안 적음'); at(P.OUT); assert.equal(s.calls.length,0); at({lat:P.OUT.lat+.006,lng:P.OUT.lng},500); assert.equal(s.calls.length,0,'부정확한 위치는 무시');
at({lat:P.OUT.lat+.006,lng:P.OUT.lng}); assert.deepEqual(s.calls,[['gps',true,'a']],'라스올라스를 벗어나면 출발'); 
s=mk({ls:{'km.driver.ready':'1'},cars:[{id:'a',driver:{name:'DJ',by:'DJ'},leave:{OUT:{at:Date.now()}}}]}); s.w({coords:{latitude:P.OUT.lat,longitude:P.OUT.lng,accuracy:9}}); s.w({coords:{latitude:P.OUT.lat+.006,longitude:P.OUT.lng,accuracy:9}}); assert.deepEqual(s.calls,[['join']],'다른 차가 나가 있으면 새 차로');
s=mk({ls:{'km.truck.gps':'1'},cars:[{id:'a',driver:{name:drv,by:drv},leave:{OUT:{at:Date.now()}}}]}); assert(/Location is on/.test(s.box.innerHTML)&&/Directions/.test(s.box.innerHTML)&&/HOLLYWOOD/.test(s.box.innerHTML));
console.log('🎉 전부 통과');
