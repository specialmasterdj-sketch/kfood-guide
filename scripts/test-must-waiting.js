// 주문한 품목은 입고까지(7일) 점검에서 빠지는지 — km-must-stock.js mark/count/next
const fs = require('fs'), path = require('path'), assert = require('assert');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, '..', 'km-must-stock.js'), 'utf8'));
const K = global.window.kmMust, now = Date.now(), D = 864e5;
const today = K.day(now), T = Math.max(now - 60000, 0);
assert.equal(K.mark(null, null, 0), '');
assert.equal(K.mark(null, null, now - 2 * D), 'ord', '표시 없이 주문만 해도 입고 대기');
assert.equal(K.mark(null, null, now - 8 * D), '', '7일 지나면 다시 점검');
assert.equal(K.mark({ k:'have', kts: now - 3 * D }, null, now - 2 * D), 'ord');
assert.equal(K.mark({ k:'have', kts: now }, null, now - 2 * D), 'have', '오늘 직접 누른 것이 우선');
assert.equal(K.mark({ k:'none', kts: T }, null, now), 'ord', '❌ 뒤에 주문 → 대기');
assert.equal(K.mark({ k:'none', kts: now }, null, now - D), 'none', '주문 뒤에 ❌ → ❌ 그대로');
assert.equal(K.mark({ k:'none', kts: now }, K.day(now - D), now), '', '지난 날짜 계산에는 영향 없음');
const c = K.count([{ code:'a' }, { code:'b' }, { code:'c' }], { b:{ k:'have', kts:now, kby:'X' } }, today, { a: now - D });
assert.deepEqual([c.total, c.chk, c.ord, c.have], [3, 2, 1, 1]);
const n = K.next({ k:'ord', kts: now - D, was:'low' }, 'have', now - D, now, 'yes');
assert.ok(n.closed && n.ask === 'came');
console.log('✅ Must-Stock 입고 대기 규칙 통과');
