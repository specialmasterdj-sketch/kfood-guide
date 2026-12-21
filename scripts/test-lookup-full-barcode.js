// 상품조회: 풀바코드 우선 (2026-12-18 "이앱 풀바코드로 조회하게해줘")
const fs=require('fs'),path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','lookup.html'),'utf8').replace(/\r\n/g,'\n'); let fail=0; const ok=(c,m)=>{ if(!c){fail++;console.log('FAIL',m);} };
const grab=(re)=>{ const m=s.match(re); if(!m) throw new Error('not found '+re); return m[0]; };
const src=[ grab(/function exactKey\(raw\)\{[^\n]*\}/), grab(/function eanCheckDigit\(digits12\)\{[\s\S]*?\n\}/), grab(/function barcodeKeys\(raw\)\{[\s\S]*?\n\}/),
  grab(/function buildIndexes\(\) \{[\s\S]*?\n\}/), grab(/function findProducts\(query\) \{[\s\S]*?\n  return \[\];\n\}/) ].join('\n');
const mk=(data)=>new Function('PRODUCTS_DATA',`let barcodeIndex={},codeIndex={},nameIndex=[],exactIndex={},__LAST_MATCH_KIND='';${src};buildIndexes();return {find:(q)=>({r:findProducts(q),k:__LAST_MATCH_KIND})}`)(data);
const SHORT={CODE:'88010430157',NAME:'OLD short row',PRICE:1.99,FULL_BARCODE:''};      // 끝자리 빠진 옛 줄
const FULL ={CODE:'880104301578',NAME:'x',PRICE:9,FULL_BARCODE:''};
// 실제 풀바코드: 8801043015783 (EAN-13)
const F13={CODE:'8801043015783',NAME:'FULL row',PRICE:2.49,FULL_BARCODE:''};
const S12={CODE:'880104301578',NAME:'short 12 row',PRICE:1.99,FULL_BARCODE:''};
let A=mk([S12,F13]);
let x=A.find('8801043015783'); ok(x.r.length===1&&x.r[0]===F13&&x.k==='exact','full scan → only the full row');
x=A.find('880104301578'); ok(x.r.length===1&&x.r[0]===S12&&x.k==='exact','typing the short code → the short row');
A=mk([S12]); x=A.find('8801043015783'); ok(x.r.length===1&&x.r[0]===S12&&x.k==='short','no full row → falls back to the old short row, flagged');
// UPC-A 12자리 ↔ 앞에 0 붙은 13자리
const U={CODE:'041789002113',NAME:'UPC',PRICE:1,FULL_BARCODE:''}; A=mk([U,{CODE:'04178900211',NAME:'short',PRICE:2,FULL_BARCODE:''}]);
x=A.find('0041789002113'); ok(x.r.length===1&&x.r[0]===U&&x.k==='exact','leading zero ignored');
x=A.find('041789002113'); ok(x.r.length===1&&x.r[0]===U,'UPC exact');
// 자체 코드
const PLU={CODE:'4011',NAME:'banana',PRICE:.59,FULL_BARCODE:''}; A=mk([PLU,U]); x=A.find('4011'); ok(x.r[0]===PLU&&x.k==='exact','in-house code');
x=A.find('banana'); ok(x.r.length===1&&x.r[0]===PLU&&x.k!=='exact','name search still works');
ok(/short-match-note/.test(s),'notice shown on fallback');
console.log(fail?'lookup-full-barcode FAILED '+fail:'lookup-full-barcode OK'); process.exit(fail?1:0);
