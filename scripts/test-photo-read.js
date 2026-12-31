// 🖼 저장된 사진(HEIC) 읽기 — 형식 알아보기 · JPG 그대로 통과 · 배송 화면 연결 (2026-12-31 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const c={window:{},Blob,Response,Uint8Array,String,Promise,Error,setTimeout,clearTimeout}; vm.createContext(c); vm.runInContext(rd('km-photo-read.js'),c); const W=c.window;
const h=(...b)=>{ const u=new Uint8Array(32); u[3]=36; const s=b.join(''); for(let i=0;i<s.length;i++) u[4+i]=s.charCodeAt(i); return u; };
assert(W.kmPhotoIsHeic(h('ftypheic\0\0\0\0mif1'))); assert(W.kmPhotoIsHeic(h('ftypmif1\0\0\0\0mif1heic'))); assert(!W.kmPhotoIsHeic(h('ftypavif\0\0\0\0mif1'))); assert(!W.kmPhotoIsHeic(h('ftypisom\0\0\0\0mp41'))); assert(!W.kmPhotoIsHeic(new Uint8Array([255,216,255,224])));
(async()=>{ const j=new Uint8Array(40); j[0]=255; j[1]=216; const b=await W.kmPhotoReady(new Blob([j],{type:'image/jpeg'})); assert.equal(b.size,40); assert.equal(b.type,'image/jpeg');
 await assert.rejects(W.kmPhotoReady(new Blob([])),e=>e.code==='read','빈 파일은 바로 알림'); await assert.rejects(W.kmPhotoReady({arrayBuffer:()=>Promise.reject(new Error('x'))}),e=>e.code==='read');
 const d=rd('dispatch-lasolas.html'); assert(d.indexOf('km-photo-read.js')>0&&d.indexOf('km-photo-read.js')<d.indexOf('km-truck.js?')); assert(/function compress\(file,maxDim,q\)\{\s*return kmPhotoReady\(file\)/.test(d)); assert(rd('sw.js').includes("'./km-photo-read.js'"));
 console.log('✅ photo-read'); })().catch(e=>{console.error(e);process.exit(1);});
