// 🚚 전담 기사: 배송 화면으로 바로 · 위치 켜기 · 라스올라스를 벗어나면 자동 출발 (2026-12-28 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const drv=/DRIVER = '([^']+)'/.exec(rd('km-delivery.js'))[1]; assert(rd('tasks.html').includes("=== '"+drv.toUpperCase()+"'"),'tasks.html 이름 = DRIVER');
const DAY=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
const mk=(o={})=>{ const ls={'chat.me':JSON.stringify({name:o.name||drv,role:'SUPERVISOR',branch:'LASOLAS'}),...(o.ls||{})}, st={calls:[],pub:[],box:{innerHTML:'',addEventListener(n,f){st.click=v=>f({target:{closest:()=>({getAttribute:()=>v})}})}},w:null};
 const store=m=>({getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]}});
 const c={window:{},document:{visibilityState:'visible',addEventListener(){},getElementById:()=>st.box},localStorage:store(ls),sessionStorage:store({}),navigator:{userAgent:o.ua||'',language:o.pl||'en',standalone:!!o.app,geolocation:{getCurrentPosition:(ok,er)=>{st.one=[ok,er]},watchPosition:f=>{st.w=f;return 1},clearWatch(){st.w=null}}},setInterval(){},setTimeout(){},console,Date,Math,JSON,Promise,
  L3:(k,e)=>e,esc:s=>s,stopNm:s=>s,clock:()=>'10:41',meName:()=>o.name||drv,CARS:o.cars||[{id:'a'}],TRIP_DAY:'x',FB:{ref:(d,p)=>p,update:(p,u)=>{st.pub.push([p,u]);return Promise.resolve()}},truckGps:(v,id)=>st.calls.push(['gps',v,id]),truckJoin:()=>st.calls.push(['join'])};
 c.isMine=x=>!!x.driver&&x.driver.by===c.meName(); c.myCar=()=>c.CARS.filter(c.isMine)[0]||null;
 vm.createContext(c); vm.runInContext(rd('km-delivery.js'),c); c.KMDelivery=c.window.KMDelivery; c.document.readyState='loading'; vm.runInContext(rd('km-iphone-install.js'),c); c.KMInstall=c.window.KMInstall; vm.runInContext(rd('km-driver.js'),c); st.ls=ls; st.K=c.KMDelivery; st.d=c.window.KMDriver; return st; };
let s=mk(); assert(/Turn on my location/.test(s.box.innerHTML)&&!s.w,'누르기 전에는 위치를 안 읽음');
s=mk({name:'Ana R.'}); assert.equal(s.box.innerHTML,'','다른 직원에게는 안 보임');
s=mk({ls:{'km.driver.ready':DAY}}); assert(/Leave Las Olas/.test(s.box.innerHTML)&&s.w);
const P=s.K.PLACES, at=(p,a=20)=>s.w({coords:{latitude:p.lat,longitude:p.lng,accuracy:a}});
at(P.HOLLYWOOD); assert.equal(s.calls.length,0,'집·다른 곳에서 열어도 출발로 안 적음'); at(P.OUT); assert.equal(s.calls.length,0); at({lat:P.OUT.lat+.006,lng:P.OUT.lng},500); assert.equal(s.calls.length,0,'부정확한 위치는 무시');
at({lat:P.OUT.lat+.006,lng:P.OUT.lng}); assert.deepEqual(s.calls,[['gps',true,'a']],'라스올라스를 벗어나면 출발'); 
s=mk({ls:{'km.driver.ready':DAY},cars:[{id:'a',driver:{name:'DJ',by:'DJ'},leave:{OUT:{at:Date.now()}}}]}); s.w({coords:{latitude:P.OUT.lat,longitude:P.OUT.lng,accuracy:9}}); s.w({coords:{latitude:P.OUT.lat+.006,longitude:P.OUT.lng,accuracy:9}}); assert.deepEqual(s.calls,[['join']],'다른 차가 나가 있으면 새 차로');
s=mk({ls:{'km.truck.gps':'1'},cars:[{id:'a',driver:{name:drv,by:drv},leave:{OUT:{at:Date.now()}}}]}); assert(/Location is on/.test(s.box.innerHTML)&&/Directions/.test(s.box.innerHTML)&&/HOLLYWOOD/.test(s.box.innerHTML));
// 누르면 진짜 위치를 확인해서 보여 준다 / 막혀 있으면 푸는 순서
s=mk(); s.click('on'); assert(/Checking your location/.test(s.box.innerHTML)); s.one[0]({coords:{latitude:P.OUT.lat,longitude:P.OUT.lng,accuracy:9}}); assert(/Location confirmed/.test(s.box.innerHTML)&&/LAS OLAS/.test(s.box.innerHTML)&&/Leave Las Olas/.test(s.box.innerHTML),s.box.innerHTML);
s=mk(); s.click('on'); s.one[1]({code:1}); assert(/Location is blocked/.test(s.box.innerHTML)&&/Safari Websites/.test(s.box.innerHTML)&&/Turn on my location/.test(s.box.innerHTML));
s=mk({cars:[{id:'a',driver:{name:drv,by:drv},leave:{OUT:{at:Date.now()}}}]}); s.click('go'); assert.deepEqual(s.calls,[['gps',true,'a']]); s.ls['km.truck.gps']='1'; s.one[0]({coords:{latitude:P.HOLLYWOOD.lat,longitude:P.HOLLYWOOD.lng,accuracy:9}}); assert(/Location confirmed/.test(s.box.innerHTML)&&/Directions/.test(s.box.innerHTML));
// 켜는 순간부터 위치·지나온 길 저장, 끄면 멈춤, 어제 켠 것은 오늘 자동으로 안 켜짐
s=mk(); s.click('on'); const G=(a,b)=>({coords:{latitude:a,longitude:b,accuracy:9}}); s.one[0](G(26.05,-80.2)); assert.equal(s.pub.length,1,'출발 전에도 저장'); assert.equal(s.pub[0][0],'dispatch/lasolas/driver/'+DAY); assert.equal(Object.keys(s.pub[0][1]).length,2);
s.w(G(26.0501,-80.2)); assert.equal(s.pub.length,1,'거의 안 움직이면 바로 또 안 보냄'); s.w(G(26.052,-80.2)); assert.equal(s.pub.length,2,'80m 넘게 움직이면 길에 한 점');
s.click('off'); assert(!s.w&&/Turn on my location/.test(s.box.innerHTML),'끄면 멈춤');
s=mk({ls:{'km.driver.ready':'2020-01-01'}}); assert(!s.w&&/Turn on my location/.test(s.box.innerHTML));
// 📲 설치 안내: 사파리로 연 아이폰에만, 메뉴 이름은 폰 언어로
const IP='Mozilla/5.0 (iPhone; CPU iPhone OS 17_6) Version/17.6 Mobile Safari'; assert(/Agregar a inicio/.test(mk({ua:IP,pl:'es-US'}).box.innerHTML)); assert(/Add to Home Screen/.test(mk({ua:IP}).box.innerHTML)); assert(!/home screen/.test(mk({ua:IP,app:1}).box.innerHTML)); assert(!/home screen/.test(mk().box.innerHTML)); assert(/<b>Safari<\/b>/.test(mk({ua:IP+' CriOS/130'}).box.innerHTML));
// 🧭 길 안내: 아이폰은 지도 앱, 그 밖은 구글 지도
const T={'km.truck.gps':'1'}, CR=()=>[{id:'a',driver:{name:drv,by:drv},leave:{OUT:{at:Date.now()}}}]; const ih=mk({ua:IP,app:1,ls:{...T},cars:CR()}).box.innerHTML; assert(/href="maps:\/\/\?daddr=26\.03303,-80\.15097&dirflg=d"/.test(ih)&&!/google\.com/.test(ih)); assert(/google\.com\/maps/.test(mk({ls:{...T},cars:CR()}).box.innerHTML));
console.log('🎉 전부 통과');
