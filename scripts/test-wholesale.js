// 🚚 도매 관리 계산 회귀 테스트 — 합계·미수금·입금 상태·요약 + 첫 화면 칸
const fs = require('fs'), path = require('path'), assert = require('assert');
const h = fs.readFileSync(path.join(__dirname, '..', 'wholesale.html'), 'utf8');
const src = h.split('/*CALC-START*/')[1].split('/*CALC-END*/')[0];
const f = new Function(src + ';return {num,total,balance,payState,summary,off,guide}')();
const o = x => Object.assign({ status:'NEW', odate:'2026-12-10', items:[{qty:3,price:19.99},{qty:0.1,price:0.35}] }, x);
assert.equal(f.total(o()), 60.01);
assert.equal(f.num('$1,250.50'), 1250.5);
assert(isNaN(f.num('-5'))); assert(isNaN(f.num('abc'))); assert.equal(f.num(''), 0);
assert.equal(f.payState(o()), 'unpaid');
assert.equal(f.payState(o({ paid:20 })), 'part');
assert.equal(f.payState(o({ paid:60.01 })), 'paid');
assert.equal(f.balance(o({ status:'CANCEL' })), 0);
assert.equal(f.balance(o({ paid:100 })), 0);
const s = f.summary([o({ddate:'2026-12-19'}), o({status:'DONE',paid:60.01,ddate:'2026-12-19'}), o({status:'CANCEL'}), o({odate:'2026-11-30'})], '2026-12-19');
assert.deepEqual(s, { open:2, today:1, due:120.02, month:120.02 });
// 💲 가격 기준 (2026-12-19 사장님: 전반 10%, TOP 5 는 최대 20%)
assert.equal(f.off(100, 10), 90); assert.equal(f.off(19.99, 20), 15.99); assert.equal(f.off(12.95, 10), 11.66);
const it = (name, d) => ({ name, rp:19.99, price:f.off(19.99, d) });
assert.deepEqual(f.guide([it('a', 20), it('b', 10), it('c', 30)], [it('A', 15), it('e', 20)]), { n:3, over:['c'] });
assert.deepEqual(f.guide([{ name:'x', rp:0, price:5 }], []), { n:0, over:[] });
const t = fs.readFileSync(path.join(__dirname, '..', 'tasks.html'), 'utf8');
assert(/go:'\.\/wholesale-map\.html'/.test(t), '첫 화면 도매 칸이 없다');
assert(/__ownerView \|\| .{0,120}'STEVEHONG' \? wholeTileHtml\(\)/.test(t), '도매 칸은 오너·임원과 스티브 홍에게만');
// 🗺 영업 지도
const m = fs.readFileSync(path.join(__dirname, '..', 'wholesale-map.html'), 'utf8');
const g = new Function(m.split('/*CALC-START*/')[1].split('/*CALC-END*/')[0] + ';return {conv,wordCat,hit,km,stats}')();
[['asian food','A'],['Restaurant','R'],['sushi','s'],['Pho','p'],['boba','b'],['boba shops','b'],['thai restaurant','t'],['포케',''],['Moon Thai','']].forEach(([q,c]) => assert.equal(g.wordCat(q), c, q));
assert.deepEqual(g.stats({ a:{status:'WON',k2:true}, b:{status:'PLAN'}, c:{status:'HOT'}, d:null }), { v:2, k:1, h:1, w:1 });
const ids = new Set();
for (const k of ['asian', 'other']) {
  const rows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'wholesale-places-' + k + '.json'), 'utf8')).rows.map(g.conv);
  assert(rows.length > (k === 'asian' ? 1500 : 10000), k + ' 가게 수가 너무 적다');
  rows.forEach(p => { assert(p.n && p.la > 25 && p.la < 26.5 && p.ln > -81 && p.ln < -80 && 'BM'.includes(p.co), JSON.stringify(p)); assert(!ids.has(p.id) && !/[.#$\[\]\/]/.test(p.id)); ids.add(p.id); });
  if (k === 'asian') assert(rows.some(p => g.hit(p, '545 b')) && rows.some(p => g.hit(p, 'chowology')));
}
console.log('✅ test-wholesale 통과');
