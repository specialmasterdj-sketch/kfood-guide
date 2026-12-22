// 🚚 메인화면: 공지 칸 없음 + 지점간 배송 칸 (2026-12-22 사장님)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'); const t=rd('tasks.html');
for(const k of ['noticeTileHtml','empNoticeBar','loadNoticeBanner','noticeMarkRead']) assert(!t.includes(k),'공지 칸이 남아 있음: '+k);
assert(/\}\)\.join\(''\) \+ deliveryTileHtml\(\) \+ \(__ownerView/.test(t),'첫 화면 칸 목록에 지점간 배송');
const fn=t.replace(/\r/g,'').match(/^function deliveryTileHtml\(\)\{[\s\S]*?^\}/m)[0];
for(const [i,n] of [[0,'지점간 배송'],[1,'Store Delivery'],[2,'Entrega entre Tiendas']]){ const h=vm.runInNewContext(fn+';deliveryTileHtml()',{hqT:(...a)=>a[i]}); assert(h.includes(n)&&h.includes('./dispatch-lasolas.html'),n); assert(rd('dispatch-lasolas.html').includes("title:'"+n+"'")&&rd('nav-sidebar.js').includes(n)&&rd('apps.html').includes(n),n+' 이름 통일'); }
assert(/href: '\.\/updates\.html', badge: 'updates'/.test(rd('nav-sidebar.js')),'공지는 왼쪽 메뉴에 그대로');
console.log('🎉 전부 통과');
