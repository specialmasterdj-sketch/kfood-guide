// 🚚 All Apps 에 발송 주문 두 칸이 항상 있어야 한다 (2026-12-23 사장님: 코럴이 쓰던 칸이 사라졌음)
const fs=require('fs'),path=require('path'),assert=require('assert'); const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const a=rd('apps.html'),p=rd('dispatch-order-lasolas.html');
for(const h of ['dispatch-order-lasolas.html','dispatch.html','dispatch-lasolas.html']) assert.equal(a.split('href="./'+h+'"').length,2,h);
for(const k of ['dispatchord_name','dispatch_name','storedlv_desc']) assert.equal(a.split(k+":'").length,4,k+' 한·영·스페인어');
assert(p.includes("'dispatch/lasolas/orders'")&&!p.includes("'dispatch/orders'"),'라스올라스 주문 자리에 저장');
assert(p.includes("fetch('./dispatch-order-lasolas.html?b='"),'자기 파일 버전을 봄');
console.log('🎉 전부 통과');
