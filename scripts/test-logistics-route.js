// 🚚 Logistic 메뉴 → 재고 방 + 라스올라스 출발 배송 순서 회귀 테스트 (2026-12-22 사장님)
// 버그: 메뉴가 chat.html#need_overstock 로 갔는데 채팅은 ?room= 만 읽어서 마지막에 보던 방(Fix App Request)이 열림.
// 실행: node scripts/test-logistics-route.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fail = 0; const ok = (c, l) => { console.log((c ? '  ✅ ' : '  ❌ ') + l); if (!c) fail++; };
const chat = rd('chat.html'), lo = rd('dispatch-lasolas.html');
console.log('1) 어느 메뉴에서 눌러도 재고 방');
const line = (chat.match(/const roomMatch = [^\n]*;/) || [''])[0].replace('const roomMatch =', 'roomMatch =');
const room = url => { const u = new URL(url, 'https://x/'), c = { location: { search: u.search, hash: u.hash }, roomMatch: null }; vm.createContext(c); vm.runInContext(line, c); return c.roomMatch && c.roomMatch[1]; };
const links = { 'hub.html': /en:'Logistics',[^\n]*?href:'([^']+)'/, 'apps.html': /cat-logistics" href="([^"]+)"/ };
for (const f in links) { const m = rd(f).match(links[f]); ok(m && room(m[1]) === 'need_overstock', f + ' → ' + (m && m[1])); }
ok(!/Logistics → Chat/.test(rd('nav-sidebar.js')) && /dispatch-lasolas\.html/.test(rd('nav-sidebar.js')), '왼쪽 메뉴: Logistics → Chat 없음(2026-12-23 사장님), 지점간 배송은 있음');
ok(room('chat.html#need_overstock') === 'need_overstock', '예전 주소(#need_overstock)도 재고 방');
ok(room('chat.html?room=hr_inquiries') === 'hr_inquiries', '?room= 는 그대로');
ok(room('chat.html') === null && room('chat.html#kimchi_mart_app_lab') === null, '다른 주소는 예전처럼 마지막 방');
console.log('2) 배송 순서 = 할리우드 → 펨브록 → 코럴스프링');
const g = n => (lo.match(new RegExp('^(?:var|function) ' + n + '\\b[^\\n]*', 'm')) || [''])[0];
const c = {}; vm.createContext(c);
vm.runInContext(['BRANCHES', 'ROUTE', 'brNorm', 'stopOf', 'orderRank', 'cmpRoute'].map(g).join('\n'), c);
const o = (branch, at, x) => Object.assign({ branch, at, status: 'requested' }, x);
const list = [o('MIAMI', 9), o('CORAL SPRINGS', 8), o('HOLLYWOOD', 1, { status: 'sent' }), o('PEMBROKE_PINES', 7), o('HOLLYWOOD', 2), o('PEMBROKE PINES', 9), o('HOLLYWOOD', 5)];
try { list.sort(c.cmpRoute); } catch (e) {}
ok(list.map(x => x.branch[0] + x.at).join() === 'H5,H2,P9,P7,C8,M9,H1', '목록 순서: ' + list.map(x => x.branch[0] + x.at).join());
ok(c.brNorm && c.brNorm('CORAL_SPRINGS') === 'CORAL SPRINGS' && c.brNorm('LASOLAS') === 'LAS OLAS', '내 지점이 받을 지점으로 자동 선택되는 이름 맞춤');
ok(/fetch\('\.\/dispatch-lasolas\.html/.test(lo), '자동 새로고침이 자기 파일의 버전을 봄');
console.log('3) Route to Las Olas 요청이 함께 나옴 (받은 것·취소·라스올라스 자기 것 제외, 매장 순서)');
const r3 = { JSON, console, LANG: 'ko', localStorage: { getItem: () => JSON.stringify(r3.me) }, me: { name: 'DJ', role: 'OWNER', branch: 'MIAMI' } }; vm.createContext(r3);
vm.runInContext(['BRANCHES', 'ROUTE', 'brNorm', 'stopOf', 'ROUTE_ROUNDS', 'L3', 'routeStage'].map(g).join('\n') + '\n' + (lo.replace(/\r/g, '').match(/^function routeLines\(\)\{[\s\S]*?^\}/m) || [''])[0], r3);
const w = (...a) => Object.fromEntries(a.map(b => [b, { qty: 2 }]));
r3.ROUTE_ROUNDS = { _items: { x: {} }, a: { hub: true, name: 'A', status: 'open', wants: w('MIAMI', 'CORAL_SPRINGS', 'PEMBROKE_PINES', 'HOLLYWOOD', 'LASOLAS'), received: { CORAL_SPRINGS: { by: 'x' } } },
  b: { hub: true, name: 'B', status: 'cancelled', wants: w('HOLLYWOOD') }, c: { hub: true, name: 'C', status: 'shipping', wants: w('HOLLYWOOD') }, d: { name: 'D', status: 'open', wants: w('HOLLYWOOD') }, e: { hub: true, name: 'E', status: 'open', wants: { HOLLYWOOD: { qty: 0 } } } };
const rl = () => { try { return r3.routeLines().map(x => x.branch[0] + x.name + ':' + x.st).join(); } catch (e) { return String(e); } };
ok(rl() === 'HA:requested,HC:shipping,PA:requested,MA:requested', '임원 (안 실은 것 먼저): ' + rl());
r3.me = { name: 'X', role: 'STAFF', branch: 'PEMBROKE_PINES' }; ok(rl().split(',').length === 4, '2026-12-22 사장님: 누구나 전 지점을 본다: ' + rl());
r3.me = { name: 'X', role: 'STAFF', branch: 'LASOLAS' }; ok(rl().split(',').length === 4, '라스올라스는 전부');
if (fail) { console.error('❌ ' + fail + '건 실패'); process.exit(1); } console.log('🎉 전부 통과');
