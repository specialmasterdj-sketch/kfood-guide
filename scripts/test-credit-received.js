// 벤더 크레딧: "✅ 받음" — 이미 크레딧 받은 상품을 ① 미요청 목록에서 빼되 기록은 남긴다 (2026-12-16)
const fs=require('fs'),path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','credit.html'),'utf8'); let fail=0; const ok=(c,m)=>{ if(!c){fail++;console.log('FAIL',m);} };
const m=s.match(/function trStage\(id, p\)\{[\s\S]*?\n\}/); ok(m,'trStage found');
const trStage=new Function('creditFor','crStage',m[0]+';return trStage')(()=>null,()=>3);
ok(trStage('a',{}).st===1,'untouched item stays in ①');
ok(trStage('a',{creditGot:{ts:1}}).st===6,'received item moves to ⑥');
ok(trStage('a',{creditSkip:{why:'x'}}).st===7,'not-creditable stays ⑦');
ok(/trGot\(\\''\+x\.id\+'\\',1\)/.test(s),'① row has the Received button');
ok(/trGot\(\\''\+x\.id\+'\\',0\)/.test(s),'⑥ row has Undo');
const g=s.match(/window\.trGot = async[\s\S]*?\n\};/)[0];
ok(/update\([^)]*'\/products\/'\+id\), \{ creditGot: val \}/.test(g),'only sets creditGot on the product (record kept)');
ok(!/remove\(/.test(g),'never deletes');
console.log(fail?'credit-received FAILED':'credit-received OK'); process.exit(fail?1:0);
