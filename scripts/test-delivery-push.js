// 🔔 배송 답 → 요청한 사람 폰 푸시 (functions/index.js deliveryAnswerPush, 2026-12-22 사장님)
const fs=require('fs'),path=require('path'),assert=require('assert');
const s=fs.readFileSync(path.join(__dirname,'..','functions','index.js'),'utf8');
const i=s.indexOf('exports.deliveryAnswerPush'); const src=s.slice(i,s.indexOf('\n);',i)+3).replace(/\r/g,'');
const normSrc=s.match(/const norm = .*/)[0];
let sent=[],removed=[];
const users={a:{name:'DANIEL BANOS',status:'approved',fcm:{'t1%3A':1,dead:1}},b:{name:'Jose Daniel Banos',status:'approved',fcm:{x:1}},c:{name:'Daniel Banos',status:'pending',fcm:{y:1}},d:{name:'DJ',status:'approved',fcm:{z:1}}};
const admin={database:()=>({ref:p=>({get:async()=>({val:()=>p==='users'?users:null}),remove:async()=>{removed.push(p);}})}),messaging:()=>({send:async m=>{ if(m.token==='dead'){const e=new Error('x');e.code='messaging/registration-token-not-registered';throw e;} sent.push(m);}})};
const ex={}; new Function('exports','onValueCreated','admin','console',normSrc+'\n'+src)(ex,(o,f)=>Object.assign(f,{o}),admin,{log(){},warn(){}});
const f=ex.deliveryAnswerPush, run=async(name,v)=>{sent=[];removed=[];await f({params:{name,id:'m1'},data:{val:()=>v}});};
(async()=>{
  assert.equal(f.o.ref,'/inventory/notify/{name}/{id}');
  await run('DANIEL_BANOS',{from:'DJ',text:'💬 Gloves: vinyl?',ts:Date.now(),url:'dispatch-lasolas.html#tk=LAS_OLAS'});
  assert.equal(sent.length,1,'그 사람 기기에만'); assert.equal(sent[0].token,'t1:'); assert(sent[0].data.url.endsWith('/kfood-guide/dispatch-lasolas.html#tk=LAS_OLAS')); assert.equal(sent[0].data.tag,'km-note-m1'); assert.deepEqual(removed,['users/a/fcm/dead'],'죽은 토큰만 지움');
  await run('DANIEL_BANOS',{from:'DJ',text:'x',ts:Date.now(),url:'https://evil.example/a.html'}); assert(sent[0].data.url.startsWith('https://specialmasterdj-sketch.github.io/kfood-guide/'),'바깥 주소 금지');
  await run('DJ',{from:'DJ',text:'x',ts:Date.now()}); assert.equal(sent.length,0,'본인에게는 안 보냄');
  await run('DANIEL_BANOS',{from:'DJ',text:'x',ts:Date.now()-3600000}); assert.equal(sent.length,0,'지난 것은 안 보냄');
  console.log('✅ test-delivery-push 통과');
})().catch(e=>{console.error('❌',e.message);process.exit(1);});
