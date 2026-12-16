// 벤더 크레딧 화면: 요청 대상 줄에 "언제 등록(사진 찍어 올림)했는지"가 보여야 한다 (2026-12-16)
const fs=require('fs'),path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','credit.html'),'utf8'); let fail=0; const ok=(c,m)=>{ if(!c){fail++;console.log('FAIL',m);} };
ok(/kmWhenLine\(x\) \+/.test(s),'row must include the added-date line');
const src=s.match(/function kmYmd[\s\S]*?function kmWhenLine[\s\S]*?\n    \(x\.addedBy[\s\S]*?'<\/div>'; \}/)[0];
const L={rcAdded:{ko:'📷 등록 {d} ({a})'},rcDisc:{ko:'폐기 {d}'},agoToday:{ko:'오늘'},agoDays:{ko:'{n}일 전'},agoWeeks:{ko:'{n}주 전'},agoMonths:{ko:'{n}개월 전'}};
const f=new Function('L','const LANG="ko";function t(k,v){let s=L[k].ko;if(v)for(const x in v)s=s.split("{"+x+"}").join(v[x]);return s}function esc(x){return String(x==null?"":x)}'+src+';return {kmAgo,kmWhenLine,kmYmd}')(L);
const now=Date.UTC(2026,11,16,18), D=86400000;
ok(f.kmAgo(now,now)==='오늘','today'); ok(f.kmAgo(now-5*D,now)==='5일 전','days'); ok(f.kmAgo(now-21*D,now)==='3주 전','weeks'); ok(f.kmAgo(now-95*D,now)==='3개월 전','months');
ok(f.kmWhenLine({})==='','no date -> empty'); ok(/등록 \d{4}-\d\d-\d\d/.test(f.kmWhenLine({addedAt:now-5*D,addedBy:'A',discardedAt:now})),'line text');
console.log(fail?'credit-added-date FAILED':'credit-added-date OK'); process.exit(fail?1:0);
