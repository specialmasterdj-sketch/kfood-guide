/* ============================================================
   km-must-stock.js — 🏆 Must-Stock Items 공용 (2026-12-18 사장님:
   "이제 탑 500은 없는 거야. 그 대신에 Must-Stock Items 페이지로 다 통일")
     목록 = top1000/<지점>.json + inventory/top1000Add/<지점> + 주류(순위 100위까지) − inventory/top1000Hide/<지점>
            (top500.html?top=1000 과 같은 규칙)
     표시 = inventory/top500/<지점>/<코드> {k:'have'|'low'|'none'|'ord', kts, kby, was, rcv}  — 있음·조금·없음은 그날 것만, 오더는 7일
            was = 🛒 로 바꾸기 직전 매대 상태 · rcv = 📦 입고 확인 시각 (그 전 주문은 끝난 것으로 본다 — kimchi-mart-order/must-link.js)
     하루 요약 = inventory/keyItems/must/sent/<날짜>/<지점> {at,name,total,chk,have,none,ord,people}
            → 채팅 매니징 룸·보고 현황판·독촉이 이 요약을 읽는다 (표시는 품목마다 마지막 것만 남아 지난 날을 다시 셀 수 없음)
   완료 기준 = 90% 이상 확인 (Must-Stock Items 화면의 초록색과 같음)
   ============================================================ */
(function(){
  const FB = 'https://kimchi-mart-order-default-rtdb.firebaseio.com';
  const DONE = 0.9, WEEK = 7 * 864e5;
  const BRS = ['MIAMI', 'PEMBROKE_PINES', 'HOLLYWOOD', 'CORAL_SPRINGS', 'LASOLAS'];
  // 2026-12-21: toLocaleDateString 을 매번 부르면 품목 2천 개에 몇 초가 걸려 버튼이 늦게 눌렸다 → 포맷터 한 번만 만들고 결과를 기억
  const DAY_F = new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York' }), DAY_M = new Map();
  const day = ts => { const k = Math.floor(+ts / 60000); let v = DAY_M.get(k); if (v === undefined) { if (DAY_M.size > 20000) DAY_M.clear(); v = DAY_F.format(new Date(ts)); DAY_M.set(k, v); } return v; };
  const dg = c => String(c).replace(/\D/g, '').replace(/^0+/, '');
  const hk = c => 'c' + String(c).replace(/\D/g, '');
  async function get(path){   // 로그인 토큰이 늦게 붙으면 401 → 다시
    for (let i = 0; i < 8; i++) {
      const r = await fetch(FB + '/' + path + '.json?t=' + Date.now(), { cache:'no-store' });
      if (r.ok) return r.json();
      if (r.status !== 401) break;
      await new Promise(z => setTimeout(z, 700));
    }
    throw new Error('must-stock load: ' + path);
  }
  async function list(br){
    const [base, add, hid, alc] = await Promise.all([
      fetch('./top1000/' + br + '.json?d=' + day(Date.now())).then(r => { if (!r.ok) throw new Error('list ' + br); return r.json(); }),
      get('inventory/top1000Add/' + br), get('inventory/top1000Hide/' + br),
      fetch('./top1000/alcohol.json?v=20261215').then(r => r.ok ? r.json() : null).catch(() => null) ]);
    const out = new Map();
    (base.items || []).forEach(p => out.set(p.code, p));
    Object.values(add || {}).forEach(v => { if (v && v.code && !out.has(String(v.code))) out.set(String(v.code), { code:String(v.code), name:v.name || '', qty:0, added:1 }); });
    const hv = new Set([...out.keys()].map(dg));
    ((alc && alc.items) || []).forEach(a => { const k = dg(a.code), ar = +((a.st || {})[br]) || 0; if (k && !hv.has(k) && ar && ar <= 100) { hv.add(k); out.set(a.code, { code:a.code, name:a.name, cat:'ALCOHOL', qty:0, alc:1 }); } });
    const H = hid || {}; [...out.keys()].forEach(c => { if (H[hk(c)]) out.delete(c); });
    return [...out.values()];
  }
  // 그날 기준 표시: 'have' | 'low' | 'none' | 'ord' | ''
  // ordTs = 오더센터에서 주문한 시각(아직 입고 확인 전, 없으면 0) — 2026-12-21 직원 불만: "주문한 물건은 올 때까지 점검할 필요가 없다"
  //   오늘 직접 누른 표시가 없거나, ❌·🔸 를 누른 뒤에 주문했으면 → 🛒 (7일)
  function mark(s, d, ordTs){
    d = d || day(Date.now());
    if (ordTs && d === day(Date.now()) && Date.now() - ordTs < WEEK) {
      const m = mark(s, d);
      if (!m || ((m === 'none' || m === 'low') && ordTs > +s.kts)) return 'ord';
      return m;
    }
    if (!s || !s.k || !s.kts) return '';
    if (s.k === 'ord') return day(s.kts) <= d && Date.parse(d + 'T23:59:59-05:00') - s.kts < WEEK + 864e5 && (d !== day(Date.now()) || Date.now() - s.kts < WEEK) ? 'ord' : '';
    return day(s.kts) === d ? s.k : '';
  }
  // 이 지점의 아직 안 들어온 주문 { 코드: 주문 시각 } — 오더센터 주문 기록(expiry/<지점>/ordRecent) ↔ 연결표(top1000-map.json)
  let MAP = null;
  async function orders(br, items, marks){
    if (!MAP) MAP = fetch('https://specialmasterdj-sketch.github.io/kimchi-mart-order/top1000-map.json?v=20261221a').then(r => { if (!r.ok) throw new Error('map'); return r.json(); }).then(j => {
      const rev = {}; const put = (i, v, p) => { (rev[i] = rev[i] || []).push((v + '::' + p).replace(/[.#$\[\]\/]/g, '_')); };
      Object.entries(j.vendors || {}).forEach(([v, m]) => Object.entries(m).forEach(([p, i]) => put(i, v, p)));
      Object.entries(j.more || {}).forEach(([v, m]) => Object.entries(m).forEach(([p, a]) => a.forEach(i => put(i, v, p))));   // 한 벤더 품번이 여러 상품(낱개·묶음)을 채울 때
      return { rev, codes: j.codes || {}, same: j.same || {} }; });
    let m, o;
    try { [m, o] = await Promise.all([MAP, get('expiry/' + br + '/ordRecent')]); } catch(e){ MAP = null; console.warn('[must-stock] orders', e); return {}; }
    const inv = {}, out = {}; Object.keys(m.codes).forEach(i => { if (m.codes[i][br] != null) inv[m.codes[i][br]] = i; });
    items.forEach(p => { let t = 0; const rcv = +((marks || {})[p.code] || {}).rcv || 0;
      const i0 = inv[p.code] || ('c' + dg(p.code));
      (m.rev[m.same[i0.slice(1)] || i0] || []).forEach(k => { const x = (o || {})[k]; if (x && +x.ts > rcv && +x.ts > t) t = +x.ts; });
      if (t) out[p.code] = t; });
    return out;
  }
  function count(items, marks, d, ord){
    const c = { total:items.length, chk:0, have:0, low:0, none:0, ord:0, at:0, name:'', people:{} };
    d = d || day(Date.now());
    items.forEach(p => { const s = (marks || {})[p.code], m = mark(s, d, (ord || {})[p.code]); if (!m) return;
      c[m] = (c[m] || 0) + 1; c.chk++;
      if (s && s.kts && day(s.kts) === d) { if (s.kby) c.people[s.kby] = (c.people[s.kby] || 0) + 1; if (s.kts > c.at) { c.at = s.kts; c.name = s.kby || ''; } } });
    return c;
  }
  /* 📦 2026-12-19 사장님 "3단계 시작" — 주문한 품목에 ✅ 있음 을 누르면 입고 완료.
       prev 지금 기록 · k 누른 것 · open 아직 안 닫힌 주문 시각(없으면 0) · ans 질문에 대한 답('yes'|'no')
       비어 있던 품목(❌ 또는 비어서 주문한 🛒)에 ✅ → 들어온 것이므로 자동으로 닫는다.
       물건이 남아 있을 때 주문했거나 오늘 주문한 것은 알 수 없으므로 한 번 묻는다 (ask 'came').
       ✅ 였다가 다시 ❌·🔸 인데 주문이 열려 있으면 '들어왔다가 떨어졌나' 를 묻는다 (ask 'sold').
       10분 안에 고쳐 누른 것은 잘못 누른 것으로 보고 되돌린다. */
  function next(prev, k, open, now, ans){
    const p = prev || {}, kts = +p.kts || 0, recent = now - kts < 6e5, undo = p.k === 'have' && +p.rcv && +p.rcv === kts && recent;
    const patch = { k, kts: now, was: k === 'ord' ? (p.k === 'ord' ? p.was || null : p.k || null) : null };
    let ask = '', ts = open || 0;
    if (k === 'have') {
      if (p.k === 'ord') ts = Math.max(ts, kts);
      const today = !!ts && day(ts) === day(now), empty = (p.k === 'none' && !recent) || (p.k === 'ord' && (!p.was || p.was === 'none'));
      if (empty && !today) patch.rcv = now;
      else if (p.k === 'ord' || (empty && today) || (p.k === 'low' && open && !recent)) { ask = 'came'; if (ans === 'yes') patch.rcv = now; }
    } else if (undo) patch.rcv = null;
    else if ((k === 'none' || k === 'low') && p.k === 'have' && open && kts >= open && !recent && day(open) !== day(now)) { ask = 'sold'; if (ans === 'yes') patch.rcv = now; }
    return { patch, ask, ts, closed: !!patch.rcv };
  }
  const isDone = r => !!(r && r.total && r.chk / r.total >= DONE);
  async function live(br, d){ const [l, m] = await Promise.all([list(br), get('inventory/top500/' + br)]); return count(l, m, d, await orders(br, l, m)); }
  // 오늘 요약 저장 — 여러 명이 나눠 점검하므로 서버 표시를 다시 읽어 센다
  async function save(br){
    if (BRS.indexOf(br) < 0) return null;
    const d = day(Date.now()), c = await live(br, d);
    if (!c.at) return c;   // 오늘 누른 것이 없으면 (지난 오더 표시뿐) 기록하지 않는다
    const people = {}; Object.keys(c.people).forEach(n => { people[n.replace(/[.#$\[\]\/]/g, '_')] = c.people[n]; });
    const r = await fetch(FB + '/inventory/keyItems/must/sent/' + d + '/' + br + '.json', { method:'PUT', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify(Object.assign({}, c, { people })) });
    if (!r.ok) throw new Error('must-stock save ' + r.status);
    return c;
  }
  const timers = {};
  function saveSoon(br){ clearTimeout(timers[br]); timers[br] = setTimeout(() => save(br).catch(e => console.warn('[must-stock]', e)), 6000); }
  // 요약: { 날짜: { 지점: rec } }
  async function sent(sinceDay){
    for (let i = 0; i < 8; i++) {
      const r = await fetch(FB + '/inventory/keyItems/must/sent.json?orderBy=%22$key%22&startAt=%22' + sinceDay + '%22', { cache:'no-store' });
      if (r.ok) return (await r.json()) || {};
      if (r.status !== 401) break;
      await new Promise(z => setTimeout(z, 700));
    }
    throw new Error('must-stock sent');
  }
  window.kmMust = { BRS, DONE, day, list, mark, next, count, orders, isDone, live, save, saveSoon, sent, marks: br => get('inventory/top500/' + br) };
})();
