// 📶 실시간 연결이 멈춘 폰에서도 읽고 저장된다 (2026-12-28 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),src=fs.readFileSync(path.join(__dirname,'..','km-fb-live.js'),'utf8');
const wait=n=>new Promise(r=>setTimeout(r,n)), Q=(p,q)=>({key:p,toString:()=>'https://x/'+p,_queryIdentifier:q?'{"i":".key","l":3}':'default',_queryParams:q||{}});
const mk=(o={})=>{ const st={http:[],sdk:[],subs:{},db:o.db||{v:1}}; const fb={db:{},ref:(d,p)=>Q(p),onValue:(q,cb,er)=>{st.subs[q.key]={cb,er};return()=>{st.off=q.key}}};
 ['get','update','set','remove'].forEach(k=>fb[k]=(...a)=>{st.sdk.push(k);return Promise.resolve('sdk')});
 const c={window:{},setTimeout,clearTimeout,Date,Promise,JSON,Object,String,Error,encodeURIComponent}; vm.createContext(c); vm.runInContext(src,c);
 st.api=c.window.KMLive(fb,{wait:40,poll:40,giveUp:1e6,fetch:(u,i)=>{st.http.push([(i&&i.method)||'GET',u,i&&i.body]); return o.net===false?Promise.reject(new Error('x')):Promise.resolve({ok:!o.status,status:o.status||200,json:()=>Promise.resolve(st.db)})}});
 st.conn=v=>st.subs['.info/connected'].cb({val:()=>v}); return st; };
(async()=>{
 let s=mk(),got=[]; s.conn(false); const off=s.api.onValue(Q('orders',{limitSet_:true,limit_:3,viewFrom_:'r'}),x=>got.push(x.val())); await wait(70);
 assert.deepEqual(got,[{v:1}],'멈춘 연결 → REST 로 받음'); assert.equal(s.http[0][1],'https://x/orders.json?orderBy=%22%24key%22&limitToLast=3');
 await wait(60); assert.equal(got.length,1,'같은 내용은 다시 안 그림'); s.db={v:2}; await wait(70); assert.deepEqual(got[1],{v:2},'새 내용은 따라옴');
 await s.api.update(Q('trip'),{'leave/OUT':1}); assert.deepEqual(s.http.filter(x=>x[0]==='PATCH'),[['PATCH','https://x/trip.json','{"leave/OUT":1}']]); assert.deepEqual(s.sdk,[],'한 번만 저장');
 assert.deepEqual((await s.api.get(Q('a'))).val(),{v:2});
 s.conn(true); s.subs.orders.cb({val:()=>({v:9})}); let n=s.http.length; await wait(100); assert.equal(s.http.length,n,'연결되면 REST 멈춤'); assert.deepEqual(got[got.length-1],{v:9}); await s.api.set(Q('z'),1); assert.deepEqual(s.sdk,['set']);
 s.conn(false); await wait(130); assert(s.http.length>n,'끊기면 다시 REST'); off(); n=s.http.length; await wait(90); assert.equal(s.http.length,n,'그만 보면 멈춤');
 s=mk({net:false}); s.conn(false); assert.equal(await s.api.update(Q('t'),{a:1}),'sdk','인터넷이 아예 없으면 연결될 때 저장');
 s=mk({status:401}); s.conn(false); await assert.rejects(s.api.update(Q('t'),{a:1}),/sign-in/); assert.deepEqual(s.sdk,[]);
 s=mk(); let e=0; s.conn(true); s.api.onValue(Q('p'),()=>{},()=>e++); s.subs.p.er(new Error('denied')); await wait(90); assert.equal(e,1); assert.equal(s.http.length,0);
 console.log('🎉 전부 통과'); process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
