// 🔒 전담 기사 순서 고정 (2026-12-28 사장님: 라스올라스 → 할리우드 → 펨브록 → 코럴스프링 → 라스올라스)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const c={window:{},localStorage:{getItem:()=>null},console,Date,Math,JSON,document:{addEventListener(){},getElementById:()=>null}}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','km-delivery.js'),'utf8'),c); const K=c.window.KMDelivery,P=K.PLACES,T=Date.now(),M=6e4;
const put=(t,u)=>{t=JSON.parse(JSON.stringify(t));for(const k in u){const [a,b]=k.split('/');(t[a]=t[a]||{})[b]=u[k];}return t}, eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
let t={leave:{OUT:{at:T-90*M}}}; eq(K.routeOf(t),['HOLLYWOOD','PEMBROKE_PINES','CORAL_SPRINGS','BACK']);
let u=K.fixedStep(t,P.PEMBROKE_PINES,T,true,'G'); assert(!('route' in u)&&u['arrive/HOLLYWOOD'].skip&&u['leave/HOLLYWOOD'].skip&&u['arrive/PEMBROKE_PINES'].gps); t=put(t,u);
let p=K.plan(t,T); assert(p.stops[0].skip&&!p.stops[1].skip); assert.equal(p.next.kind+p.next.stop,'leavePEMBROKE_PINES'); assert.equal(K.lastStep(t).stop,'PEMBROKE_PINES'); assert(p.stops[2].eta>T);
assert.equal(K.fixedStep(t,P.PEMBROKE_PINES,T+M,true,'G'),null,'같은 매장은 한 번만'); assert.equal(K.fixedStep(t,P.CORAL_SPRINGS,T,false,'G'),null,'지나가는 중에는 안 적음');
u=K.fixedStep(t,P.HOLLYWOOD,T+M,true,'G'); assert(!u['arrive/HOLLYWOOD'].skip,'나중에 들르면 채움'); assert.equal(K.fixedStep({leave:{OUT:{at:T}}},P.HOLLYWOOD,T,true,'G'),null,'순서대로면 원래 기록이 맡음');
t={leave:{OUT:{at:T-120*M},HOLLYWOOD:{at:T-50*M,est:1},PEMBROKE_PINES:{at:T-5*M}},arrive:{HOLLYWOOD:{at:T-70*M,est:1},PEMBROKE_PINES:{at:T-20*M}}}; p=K.plan(t,T); assert(p.stops[0].est); assert.equal(p.next.stop,'CORAL_SPRINGS'); eq(K.setTime(t,'arrive/HOLLYWOOD',T-60*M,T,'x'),{'arrive/HOLLYWOOD/at':T-60*M,'arrive/HOLLYWOOD/est':null});
const m=fs.readFileSync(path.join(__dirname,'..','km-truck-map.js'),'utf8'); assert(/var nr = !fix && !a/.test(m)&&/fix = KMDelivery\.isDriver\(\)/.test(m));
const tk=fs.readFileSync(path.join(__dirname,'..','km-truck.js'),'utf8'); assert(tk.includes("(OK || PART ? c.wait : ERR"),'지점 칸 큰 숫자 = 남은 것만');
console.log('🎉 전부 통과');
