// 🔴 2026-12-15 — 벤더 오더 센타는 로그인 지점으로 시작한다
// 신고: "오더앱을 열면 로그인한 지점이 안 뜨고 펨브록으로 뜬다. 이러다 다른 지점에 오더하겠다. 지난주에 필요 이상으로 배달이 왔다."
// 원인: 이 화면이 기기에 남은 km_branch 를 지금 지점으로 잡고 모든 벤더 링크에 ?branch= 를 붙여 보냈다.
'use strict';
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','vendor-order-center.html'),'utf8');
let fail=0; const check=(n,ok)=>{ if(!ok) fail++; console.log((ok?'✅':'❌')+' '+n); };
const iHome=html.indexOf('kimchi-mart-order/home-branch.js');
const iRead=html.indexOf("CURRENT_BRANCH = localStorage.getItem('km_branch')");
check('오더앱의 지점 맞춤 규칙(home-branch.js)을 불러온다', iHome>0);
check('km_branch 를 읽기 전에 불러온다', iHome>0 && iRead>0 && iHome<iRead);
check('defer·async 가 아니다 (읽기 전에 실행돼야 한다)', !/<script[^>]*(defer|async)[^>]*home-branch\.js/.test(html));
if(fail){ console.error('\n❌ '+fail+'건 실패'); process.exit(1); }
console.log('\n모두 통과');
