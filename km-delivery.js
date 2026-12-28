/* 🚚 지점간 배송 — 2026-12-22 사장님
   "실시간 채팅, 나의 동선, 예상 도착 시간, 지점에서 물건이 필요하다고 하면 곧바로 내가 메시지를 받게"
   · 동선   dispatch/lasolas/trip/{뉴욕 날짜} = { leave:{OUT|지점: {at,by}}, arrive:{지점:{at,by}}, late:분 }
   · 채팅   chat/messages/dispatch_log (채팅 앱의 '경유 발송 기록' 방과 같은 글 — 자동 기록은 이 화면에서 뺀다)
   · 알림   요청한 사람 ↔ DJ 1:1 방에 한 줄 → 이미 돌고 있는 chatPush 가 사장님 폰을 울린다 */
(function(){
  'use strict';
  var STOPS = ['HOLLYWOOD','PEMBROKE_PINES','CORAL_SPRINGS','BACK'];   // BACK = 라스올라스 복귀
  var DRIVE = { HOLLYWOOD:16, PEMBROKE_PINES:30, CORAL_SPRINGS:35, BACK:35 };   // 구글 지도 12/22 오전 (앞 매장에서 오는 분)
  // 🚚🚚 차마다 다른 동선 (2026-12-25 사장님 "두대가 동시에 배송을 다른 루트로"): trip.route = 'CORAL_SPRINGS,BACK'. 없으면 위 STOPS 그대로
  var LEG = { 'HOLLYWOOD|OUT':16, 'HOLLYWOOD|PEMBROKE_PINES':30, 'CORAL_SPRINGS|PEMBROKE_PINES':35, 'CORAL_SPRINGS|OUT':35, 'OUT|PEMBROKE_PINES':35, 'CORAL_SPRINGS|HOLLYWOOD':45 };   // 뒤의 둘은 어림
  function legMin(a, b){ var f = function(s){ return s === 'BACK' ? 'OUT' : s; }; return LEG[[f(a), f(b)].sort().join('|')] || 35; }
  function routeOf(trip){ var r = String((trip || {}).route || '').split(',').filter(function(s, i, a){ return STOPS.indexOf(s) >= 0 && s !== 'BACK' && a.indexOf(s) === i; }); return r.length ? r.concat(['BACK']) : STOPS; }
  // 2026-12-25 하루만: 사장님이 말로 정한 두 대의 동선. 사람 기준이다 — 다니엘 폰의 옛 화면이 첫 차(a) 자리에 위치를 켜서 사장님 차가 다니엘 차로 바뀌었다
  var PRESET = { '2026-12-25': [{ who:/^DJ/i, name:'DJ', need:'CORAL_SPRINGS', route:'CORAL_SPRINGS,BACK' }, { who:/^DANIEL/i, name:'Daniel Banos', need:'HOLLYWOOD', route:'HOLLYWOOD,PEMBROKE_PINES,BACK' }] };
  function byPerson(list, pre){
    var at = function(c){ return (c.pos || {}).at || 0; }, main = list[0], used = {}, out = pre.map(function(p){
      var c = list.filter(function(x){ return x.driver && p.who.test(x.driver.by || x.driver.name || ''); }).sort(function(a, b){ return at(b) - at(a); })[0]; if (c) used[c.id] = 1; return c || null; });
    out = pre.map(function(p, i){ var c = out[i] || list.filter(function(x){ return !x.driver && !used[x.id]; })[0], id = i ? 'b' : 'd';
      if (c) used[c.id] = 1; else c = { id:used.b ? 'd' : id };
      c = Object.assign({}, c, { name:p.name }); if (String(c.route || '').split(',').indexOf(p.need) < 0) c.route = p.route;
      // 사장님은 10:31에 이미 출발하셨다. 자리를 빼앗겼으면 그 출발 시각을 이어 쓴다
      if (!i && c.id !== 'a' && (main.leave || {}).OUT) { c.leave = Object.assign({ OUT:main.leave.OUT }, c.leave); if (!c.driver) c.driver = { name:'DJ', by:'DJ', at:main.leave.OUT.at }; }
      used[c.id] = 1; return c; });
    return out.concat(list.filter(function(x){ return !used[x.id] && x.driver && !pre.some(function(p){ return p.who.test(x.driver.by || x.driver.name || ''); }); }));
  }
  // 그날의 차 목록: 첫 차(a)는 trip/{날짜} 자체, 나머지는 trip/{날짜}/cars/{id}
  function cars(db, day){ db = db || {}; var more = db.cars || {}, list = [Object.assign({}, db, { id:'a' })].concat(Object.keys(more).sort().filter(function(k){ return more[k] && !more[k].del; }).map(function(k){ return Object.assign({}, more[k], { id:k }); }));
    return PRESET[day] ? byPerson(list, PRESET[day]) : list; }
  var UNLOAD = 20;                                                      // 매장마다 내리는 시간(가정)
  var MIN = 60000, OWNER = 'DJ', DRIVER = 'Gerardo Rufiles', ROOM = 'dispatch_log';
  var DB = 'https://kimchi-mart-order-default-rtdb.firebaseio.com';

  // 구글 지도 좌표
  // 🧭 길 안내: 아이폰은 지도 앱을 바로 연다. 구글 지도 웹 주소는 바탕화면 앱 위를 덮은 채 남아서, 앱을 열면 지도가 나왔다 (2026-12-28 사장님)
  function nav(p){ return /iPhone|iPad/.test((typeof navigator !== 'undefined' && navigator.userAgent) || '') ? 'href="maps://?daddr=' + p.lat + ',' + p.lng + '&dirflg=d"' : 'target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lng + '"'; }
  var PLACES = { OUT:{ lat:26.12802, lng:-80.15027 }, HOLLYWOOD:{ lat:26.03303, lng:-80.15097 }, PEMBROKE_PINES:{ lat:26.00657, lng:-80.29670 }, CORAL_SPRINGS:{ lat:26.26379, lng:-80.24930 } }; PLACES.BACK = PLACES.OUT;
  function km(a, b){ var r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371; }
  // 위치로 자동 기록: 다음 매장 200m 안 = 도착, 있던 매장에서 400m 밖 = 출발 (도착을 누른 지 5분도 안 됐는데 8km 넘게 떨어져 있으면 잘못 누른 것이라 출발로 적지 않는다)
  function autoStep(trip, me, now){ var n = plan(trip, now).next; if (!n || n.stop === 'OUT') return null; var d = km(me, PLACES[n.stop]); return (n.kind === 'arrive' ? d < .2 : d > .4 && !(d > 8 && now - trip.arrive[n.stop].at < 5 * MIN)) ? n : null; }
  // "15분 뒤 도착" → 저장할 값
  function etaPatch(trip, min, now, by){ var n = plan(trip, now).next, STOPS = routeOf(trip), u = {}, i, to, lv; if (!n || !(trip.leave || {}).OUT) return null;
    if (n.kind === 'leave'){ i = STOPS.indexOf(n.stop); to = STOPS[i + 1]; lv = now; u['leave/' + n.stop] = { at:now, by:by }; } else { to = n.stop; i = STOPS.indexOf(to); lv = trip.leave[i ? STOPS[i - 1] : 'OUT']; if (!lv) return null; lv = lv.at; }
    u.late = Math.round((min + (now - lv) / MIN - legMin(i > 0 || n.kind === 'leave' ? STOPS[STOPS.indexOf(to) - 1] : 'OUT', to)) * 10) / 10 || .1; return u; }
  // 기록된 시각 고치기: "10:41" → 같은 날 그 시각
  function atTime(at, s){ var m = /^(\d{1,2}):?(\d{2})\s*(am|pm|오전|오후)?$/i.exec(String(s || '').trim()); if (!m) return 0; var p = new Date(at).toLocaleTimeString('en-GB', { timeZone:'America/New_York', hour:'2-digit', minute:'2-digit' }).split(':'), h = +m[1], x = (m[3] || '').toLowerCase(); if (h > 23 || +m[2] > 59) return 0; if (/pm|오후/.test(x) && h < 12) h += 12; if (/am|오전/.test(x) && h === 12) h = 0; return at + ((h * 60 + +m[2]) - (+p[0] * 60 + +p[1])) * MIN; }
  // 기록 고치기 (2026-12-22 사장님 "시간이 안 고쳐져"): 지난 시각이면 그대로, 앞으로의 시각이면 '아직 안 함' + 예상 도착으로
  function orderOf(trip){ var o = ['leave/OUT']; routeOf(trip).forEach(function(s){ o.push('arrive/' + s); if (s !== 'BACK') o.push('leave/' + s); }); return o; }
  function clearFrom(trip, key){ var ORDER = orderOf(trip), u = { late:null }, i = ORDER.indexOf(key); if (i < 0) return null; ORDER.slice(i).forEach(function(k){ var p = k.split('/'); if (((trip || {})[p[0]] || {})[p[1]]) u[k] = null; }); return u; }
  function setTime(trip, key, at, now, by){ var p = key.split('/'), u = {}, t; if (!at) return null; if (at <= now + MIN) { u[key + '/at'] = at; var o = ((trip || {})[p[0]] || {})[p[1]] || {}; if (o.est) u[key + '/est'] = null; if (o.skip) u[key + '/skip'] = null; return u; } if (key === 'leave/OUT') return null;
    u = clearFrom(trip, key); if (p[0] === 'arrive') { t = JSON.parse(JSON.stringify(trip)); Object.keys(u).forEach(function(k){ var q = k.split('/'); if (q[1]) delete t[q[0]][q[1]]; }); t.late = 0; var n = plan(t, now).next; if (n && n.kind === 'arrive' && n.stop === p[1]) Object.assign(u, etaPatch(t, (at - now) / MIN, now, by)); } return u; }
  // 🧭 위치로 동선 자동 조정 (2026-12-25 사장님 "위치를 켜면 자동으로 지도 루트가 조정되어야"): 다음 매장에서 멀어지고 다른 매장에 가까워지면 그 매장을 먼저로
  //    base = 이 구간을 시작한 자리. 다른 차가 이미 들렀거나 지금 가고 있는 매장은 고르지 않는다. 바꿀 것이 없으면 null
  function autoRoute(my, base, me, all, now, slow){
    var n = plan(my, now).next, r = routeOf(my), ar = my.arrive || {}; if (!n || n.kind !== 'arrive') return null;
    var taken = {}; (all || []).forEach(function(c){ if (c.id === my.id) return; Object.keys(c.arrive || {}).forEach(function(s){ taken[s] = 1; }); routeOf(c).forEach(function(s){ if (r.indexOf(s) < 0) taken[s] = 1; }); var q = plan(c, now); if (q.started && !q.done && q.next.kind === 'arrive') taken[q.next.stop] = 1; });
    var can = STOPS.filter(function(s){ return s !== 'BACK' && s !== n.stop && !ar[s] && !taken[s]; }), gain = function(s){ return km(base, PLACES[s]) - km(me, PLACES[s]); }, to = null;
    if (slow) to = can.filter(function(s){ return r.indexOf(s) >= 0 && km(me, PLACES[s]) < .2; })[0];
    if (!to && km(base, me) >= 3 && gain(n.stop) < -1.5) { to = can.sort(function(a, b){ return gain(b) - gain(a); })[0]; if (to && gain(to) < 2) to = null; }
    if (!to) return null; var done = r.filter(function(s){ return ar[s]; }), rest = r.filter(function(s){ return !ar[s] && s !== to; });
    return done.concat([to], rest).join(',');
  }
  // 🔒 전담 기사는 순서 고정: 라스올라스 → 할리우드 → 펨브록 → 코럴스프링 → 라스올라스 (2026-12-28 사장님). 저절로 바꾸지 않는다
  //    위치를 늦게 켜서 앞 매장 기록이 없으면 순서를 바꾸는 대신 그 매장을 '기록 없음'(skip)으로 두고 이어 간다. 나중에 들르면 도착으로 채운다
  function fixedStep(my, me, now, slow, by){
    var n = plan(my, now).next, r = routeOf(my), ar = my.arrive || {}, lv = my.leave || {}, u = {}, s; if (!slow || !n || n.stop === 'OUT') return null;
    s = r.filter(function(x){ return x !== 'BACK' && km(me, PLACES[x]) < .2; })[0]; if (!s) return null; var ok = { at:now, by:by, gps:true };
    if (ar[s]) { if (!ar[s].skip) return null; u['arrive/' + s] = ok; u['leave/' + s] = ok; return u; }
    if (r.indexOf(s) <= r.indexOf(n.stop)) return null;
    r.slice(0, r.indexOf(s)).forEach(function(x){ if (!ar[x]) u['arrive/' + x] = { at:now - 2000, by:by, skip:1 }; if (!lv[x]) u['leave/' + x] = ar[x] ? { at:now - 1000, by:by, gps:true } : { at:now - 1000, by:by, skip:1 }; });
    u['arrive/' + s] = ok; return u;
  }
  // 두 번째 운전자가 위치만 켰을 때의 첫 동선: 아직 아무도 안 들렀고 다른 차가 지금 가는 곳이 아닌 매장
  function freeRoute(all, now){ var t = {}; (all || []).forEach(function(c){ Object.keys(c.arrive || {}).forEach(function(s){ t[s] = 1; }); var q = plan(c, now); if (q.started && !q.done && q.next.kind === 'arrive') t[q.next.stop] = 1; }); var r = STOPS.filter(function(s){ return s === 'BACK' || !t[s]; }); return (r.length > 1 ? r : STOPS).join(','); }
  function dayKey(now){ return new Date(now).toLocaleDateString('en-CA', { timeZone:'America/New_York' }); }
  // 각 매장: 도착했으면 실제 시각, 아니면 예상. 출발 전이면 eta 없음.
  function plan(trip, now){
    trip = trip || {}; var STOPS = routeOf(trip), lv = trip.leave || {}, ar = trip.arrive || {}, late = +trip.late || 0;
    var t = lv.OUT ? lv.OUT.at : 0, next = lv.OUT ? null : { kind:'leave', stop:'OUT' }, prev = 'OUT', lost = false;
    var stops = STOPS.map(function(s, i){
      var r = { id:s, arrived: ar[s] ? ar[s].at : 0, left: lv[s] ? lv[s].at : 0, eta:0, driving:false }; if ((ar[s] || {}).est) r.est = 1; if ((ar[s] || {}).skip) r.skip = 1;
      if (r.arrived){ t = r.arrived; }
      else if (t){
        if (prev !== 'OUT' && !lv[prev] && ar[prev]) t = Math.max(t, now);          // 아직 앞 매장에 있음
        var dm = legMin(prev, s); r.driving = !!lv[prev]; r.eta = t + dm * MIN;
        var gp = trip.pos, from = PLACES[prev];                                    // 차 위치가 있으면 남은 거리로 (직접 고친 시간이 우선)
        if (r.driving && !late && gp && now - gp.at < 10 * MIN && gp.at > lv[prev].at) r.eta = gp.at + Math.min(dm * 2, dm * km(gp, PLACES[s]) / km(from, PLACES[s])) * MIN;
        // 예상 시간이 10분 넘게 지났는데 차 위치도 끊겼으면 '곧 도착'이 아니라 모르는 것 (2026-12-26)
        if (r.driving && r.eta + late * MIN < now - 10 * MIN && !(gp && now - gp.at < 10 * MIN)) lost = true;
        r.lost = lost;
        if (r.driving) r.eta = Math.max(r.eta + late * MIN, now);                     // 이미 지났으면 '곧 도착'
        t = r.eta;
      }
      if (!next && !r.arrived) next = { kind:'arrive', stop:s };
      if (!next && !r.left && i < STOPS.length - 1) next = { kind:'leave', stop:s };
      if (t) t = r.left ? r.left : (r.arrived ? Math.max(r.arrived + UNLOAD * MIN, now) : t + UNLOAD * MIN);
      prev = s; return r;
    });
    return { stops:stops, next:next, started:!!lv.OUT, done: !!lv.OUT && !next };
  }
  // 마지막에 누른 것 (되돌리기용)
  function lastStep(trip){
    var best = null; ['leave','arrive'].forEach(function(k){ var o = (trip || {})[k] || {}; Object.keys(o).forEach(function(s){ if (o[s] && (!best || o[s].at > best.at)) best = { kind:k, stop:s, at:o[s].at }; }); });
    return best;
  }

  // ── 🚚 실었음: 회차 전체가 아니라 그 매장 몫만 트럭에. 다른 매장 몫이 남아 있으면 그 매장 것만 새 회차로 떼어 낸다
  //    → Route 화면·공동 오더 앱은 고치지 않아도 그대로 '배송 중' · Received 로 이어진다
  function isHub(b){ return /^LAS[_ ]?OLAS$/i.test(b); }
  function loadPatch(id, o, b, now, by, rnd){
    var u = {}, w = o && (o.wants || {})[b];
    if (!w || !(+w.qty > 0) || (o.received || {})[b] || (o.status !== 'open' && o.status !== 'ordered')) return null;
    var others = Object.keys(o.wants).filter(function(x){ return x !== b && !isHub(x) && +(o.wants[x] || {}).qty > 0 && !(o.received || {})[x]; });
    if (!others.length){ u[id + '/status'] = 'shipping'; u[id + '/arrivedBy'] = by; u[id + '/arrivedAt'] = now; u[id + '/loadPrev'] = o.status; return u; }
    var c = JSON.parse(JSON.stringify(o)); delete c.received; delete c.orderCs; c.wants = {}; c.wants[b] = w;
    c.confirmed = {}; if ((o.confirmed || {})[b]) c.confirmed[b] = o.confirmed[b];
    c.status = 'shipping'; c.arrivedBy = by; c.arrivedAt = now; c.loadPrev = o.status; c.splitFrom = id;
    u['s' + now + '_' + rnd] = c; u[id + '/wants/' + b] = null; u[id + '/confirmed/' + b] = null;
    return u;
  }
  function unloadPatch(id, o, b, origin){
    var u = {}; if (!o || o.status !== 'shipping' || !o.loadPrev || (o.received || {})[b]) return null;
    if (o.splitFrom && origin && origin.status === o.loadPrev && !(origin.wants || {})[b]){
      u[o.splitFrom + '/wants/' + b] = o.wants[b]; if ((o.confirmed || {})[b]) u[o.splitFrom + '/confirmed/' + b] = o.confirmed[b]; u[id] = null; return u;
    }
    u[id + '/status'] = o.loadPrev; u[id + '/loadPrev'] = null; u[id + '/arrivedBy'] = null; u[id + '/arrivedAt'] = null; return u;
  }

  function me(){ try { return JSON.parse(localStorage.getItem('chat.me') || 'null') || {}; } catch(e){ return {}; } }
  function norm(s){ return String(s || '').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_가-힣]/g, '').toUpperCase(); }
  function canDrive(m){ m = m || me(); var n = String(m.name || '').replace(/\s+/g, '').toUpperCase(), r = String(m.role || '').trim().toUpperCase();
    return /^(OWNER|EXECUTIVE)$/.test(r) || n === 'KWANGHONOH' || n === '노광호' || (isHub(m.branch || '') && /MANAGER|SUPERVISOR|ASST|GERENTE|매니저|점장/.test(r)); }
  function isDriver(){ return norm(me().name) === norm(DRIVER); }   // 배송 전담 기사 폰 (tasks.html 맨 위의 이름과 같게)
  function put(path, method, body){ return fetch(DB + '/' + path + '.json', { method:method, headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body) }).then(function(r){ if (!r.ok) throw new Error(r.status); return r; }); }
  function msg(text, meta){ var m = me(), ts = Date.now(); return { id:'m' + ts + Math.floor(Math.random() * 900), v:{ sender:m.name, senderBranch:m.branch || '', senderRole:m.role || '', isManager:!!m.isManager, color:'#1b5e20', text:text, ts:ts, photos:[], files:[], meta:meta || {} } }; }
  function dmRoom(name){ return 'dm__' + [norm(name), norm(OWNER)].sort().join('__'); }
  // 사장님과 배송 전담(2026-12-28 "이제는 제라도가 전담이야")께 한 줄씩. 담당이 바뀌면 DRIVER 만 고친다
  function alertOwner(text){ return Promise.all([OWNER, DRIVER].map(function(n){ return dm(n, text, 'delivery_need'); })).then(function(r){ return r[0] && r[1]; }); }
  // 🔔 답 알림 (2026-12-22 사장님 "답을 하면 글을 올린 사람에게 알림이 가도록"): 1:1 방은 채팅 화면이 열려 있을 때만 울린다
  //    → inventory/notify/{받는 이름}/{id} 에도 적으면 fb-auth-fetch.js 가 그 사람이 보는 어느 화면에서든 띄운다
  function notify(to, text, x, url){ return put('inventory/notify/' + norm(to) + '/' + x.id, 'PUT', { from:x.v.sender, text:text.slice(0, 300), ts:x.v.ts, url:url || '' }); }
  function dm(to, text, kind, url){
    var m = me(); if (!m.name || !norm(m.name) || !norm(to) || norm(m.name) === norm(to)) return Promise.resolve(true);
    var room = 'dm__' + [norm(m.name), norm(to)].sort().join('__'), x = msg(text, { kind:kind });
    return fetch(DB + '/chat/rooms/' + room + '.json', { cache:'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(old){
      var p = { lastMsg:text.split('\n')[0].slice(0, 40), lastTs:x.v.ts, lastSender:m.name };
      if (!old) { p.name = to; p.private = true; p.members = [m.name, to]; p.created = x.v.ts; }
      return put('chat/rooms/' + room, 'PATCH', p);
    }).then(function(){ return put('chat/messages/' + room + '/' + x.id, 'PUT', x.v); }).then(function(){ return kind === 'delivery_answer' ? notify(to, text, x, url) : null; }).then(function(){ return true; }, function(e){ console.warn('[delivery alert]', e); return false; });
  }
  function isTalk(m){ return !!m && !m.deleted && !!(String(m.text || '').trim() || (m.photos || []).length) && !/^🚚 \[/.test(m.text || ''); }
  function say(text, need){
    var m = me(); if (!m.name) return Promise.reject(new Error('login'));
    var x = msg((need ? '🙋 ' : '') + text, { kind: need ? 'delivery_need' : 'delivery_talk' });
    return put('chat/messages/' + ROOM + '/' + x.id, 'PUT', x.v).then(function(){
      put('chat/rooms/' + ROOM, 'PATCH', { lastMsg:x.v.text.slice(0, 40), lastTs:x.v.ts, lastSender:m.name }).catch(function(){});
    });
  }
  window.KMDelivery = { fixedStep:fixedStep, nav:nav, autoRoute:autoRoute, freeRoute:freeRoute, cars:cars, routeOf:routeOf, norm:norm, PLACES:PLACES, km:km, autoStep:autoStep, etaPatch:etaPatch, atTime:atTime, clearFrom:clearFrom, setTime:setTime, STOPS:STOPS, DRIVE:DRIVE, UNLOAD:UNLOAD, ROOM:ROOM, dayKey:dayKey, plan:plan, lastStep:lastStep, loadPatch:loadPatch, unloadPatch:unloadPatch, canDrive:canDrive, isDriver:isDriver, alertOwner:alertOwner, dm:dm, isTalk:isTalk, say:say, dmRoom:dmRoom };
})();
