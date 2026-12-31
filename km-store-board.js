/* ============================================================
   km-store-board.js — 전 지점 보고 한 장 표 (지점 × 신선 7부문 + Must-Stock + 매장 상황 보고)
   2026-12-30 사장님: "각 지점별로 보고가 한 페이지에 한 눈에 보인다면 편할텐데" ·
                      "키 아이템 체크와 맞물려서 지금의 보고들이 보일 수 있으면 좋겠어"
   쓰는 곳: chat.html 매니징 룸(방에 올라온 글로) · tasks.html 첫 화면(제출 기록으로) — 표 모양은 여기 한 곳.
   ============================================================ */
(function(){
  const FB = 'https://kimchi-mart-order-default-rtdb.firebaseio.com';
  const STORES = [['miami','MIAMI','마이애미','Miami'],['pembroke','PEMBROKE_PINES','펨브로크','Pembroke'],['hollywood','HOLLYWOOD','헐리우드','Hollywood'],['coral','CORAL_SPRINGS','코럴','Coral'],['lasolas','LASOLAS','라스올라스','Las Olas'],['wpb','WEST_PALM_BEACH','웨스트팜','W. Palm']];
  const ZONES = [['produce','🥬','야채','Prod.','Verd.'],['beef','🥩','소고기','Beef','Res'],['pork','🐷','돼지','Pork','Cerdo'],['poultry','🐔','닭','Chick','Pollo'],['seafood','🐟','수산','Fish','Mar.'],['banchan','🥢','반찬','Banch','Banch'],['hotfood','🍱','도시락','Food','Com.']];
  const CSS = `.fresh-board{flex-shrink:0;margin:0 0 10px;background:#fff;border:1.5px solid #1a5c3a;border-radius:12px;padding:8px;overflow:hidden}
.fresh-board .fb-bar{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:#1a5c3a;cursor:pointer;padding:0 2px}
.fresh-board .fb-bar span{color:#6b7280;white-space:nowrap}
.fresh-board .fb-sum{display:flex;justify-content:space-between;gap:4px;margin-top:5px;cursor:pointer}
.fresh-board .fb-sum span{flex:1 1 auto;text-align:center;font-size:11px;font-weight:700;color:#475569;background:#f1f5f9;border-radius:7px;padding:3px 2px;line-height:1.25;white-space:nowrap}
.fresh-board .fb-sum b{display:block;font-size:14px;font-weight:900}
.fresh-board .fb-sum .full b{color:#16a34a}.fresh-board .fb-sum .part b{color:#b45309}.fresh-board .fb-sum .zero b{color:#dc2626}
.fresh-board .fb-core{margin-top:5px;font-size:13px}
.fresh-board .fb-core>.hd,.fresh-board .fb-core>.rw{display:grid;grid-template-columns:1.05fr 1.45fr .95fr 1.1fr;gap:3px;align-items:center;margin-top:3px}
.fresh-board .fb-core .hd span{font-size:11px;font-weight:800;color:#475569;text-align:center;white-space:nowrap}
.fresh-board .fb-core .rw{cursor:pointer}
.fresh-board .fb-core .rw b{font-size:13px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fresh-board .fb-core .rw span{border-radius:7px;padding:5px 2px;text-align:center;font-weight:900;white-space:nowrap;line-height:1.2}
.fresh-board .fb-core i{font-style:normal;font-size:.88em}.fresh-board .fb-core i.no{color:#b91c1c}.fresh-board .fb-core i.low{color:#b45309}
.fresh-board .fb-core .full{background:#dcfce7;color:#166534}.fresh-board .fb-core .part{background:#fff7ed;color:#92400e}
.fresh-board .fb-core .zero{background:#fee2e2;color:#b91c1c}.fresh-board .fb-core .wait{background:#f8fafc;color:#94a3b8}
.fresh-board .fb-core .ft{font-size:11px;color:#6b7280;margin-top:4px}
.fresh-board .fb-core .rw u{text-decoration:none;color:#94a3b8;font-size:.8em}.fresh-board .fb-core .rw.on b{color:#1a5c3a}
.fresh-board .fb-det{margin:5px 0 8px;padding:9px 10px;background:#f0fdf4;border:1.5px solid #86c5a0;border-radius:10px;font-size:13px;color:#334155;line-height:1.45}
.fresh-board .fb-det .ds{display:flex;justify-content:space-between;gap:8px;font-weight:800;color:#0f3d28}
.fresh-board .fb-det .ds b{font-size:13.5px}.fresh-board .fb-det .ds span{white-space:nowrap}
.fresh-board .fb-det .dz{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:5px 0 2px}
.fresh-board .fb-det .dz span{display:flex;justify-content:space-between;gap:4px;border-radius:7px;padding:7px 8px;font-size:12.5px;font-weight:700;white-space:nowrap}
.fresh-board .fb-det .dz [onclick]{cursor:pointer}
.fresh-board .fb-det .full{background:#dcfce7;color:#166534}.fresh-board .fb-det .part{background:#fff7ed;color:#b45309}.fresh-board .fb-det .zero{background:#fee2e2;color:#b91c1c}
.fresh-board .fb-det .dl{display:block;margin-top:7px;padding:8px 9px;background:#fff;border-radius:8px;border:1px solid #d7e5dc;color:inherit;text-decoration:none;cursor:pointer}
.fresh-board .fb-det>.ds:not(:first-child){margin-top:8px}
.fresh-board .fb-det p{margin:2px 0 0;overflow-wrap:anywhere}
.fresh-board .fb-det em{display:block;margin-top:5px;font-style:normal;font-weight:800;color:#1a5c3a}
.fresh-board .fb-iss{margin-top:6px;font-size:12.5px;line-height:1.35;color:#b91c1c;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fresh-board .fb-bar + .fb-h{display:none}
.fresh-board .fb-bar ~ table{margin-top:6px}
.fresh-board .fb-h{display:flex;justify-content:space-between;gap:8px;font-size:13.5px;font-weight:800;color:#1a5c3a;margin:0 2px 6px}
.fresh-board .fb-h small{font-weight:600;color:#6b7280;font-size:.86em}
.fresh-board table{width:100%;min-width:0;border-collapse:separate;border-spacing:2px;table-layout:fixed}
.fresh-board th{font-size:16px;font-weight:700;padding:0 0 2px;text-align:center;line-height:1.2;background:none;border:0}
.fresh-board th small{display:block;font-size:.55em;color:#6b7280;font-weight:700;white-space:nowrap;overflow:hidden}
.fresh-board td{height:30px;text-align:center;font-size:12px;font-weight:800;border:0;border-radius:6px;background:#dcfce7;color:#166534;padding:0;line-height:1.1}
.fresh-board th:first-child{width:21%}
.fresh-board td.st{background:#f1f5f9;color:#0f172a;text-align:left;font-size:11px;letter-spacing:-.2px;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fresh-board tr[data-has]{cursor:pointer}
.fresh-board tr.on td.st{background:#1a5c3a;color:#fff}
.fresh-board td.wait{background:#f8fafc;color:#cbd5e1}
.fresh-board td.miss{background:#fee2e2;color:#b91c1c}
.fresh-board td i{display:block;font-style:normal}
.fresh-board td i.no{color:#b91c1c}.fresh-board td i.low{color:#b45309}
.fresh-board td.chk{background:#fff7ed}
.fresh-board .fb-f{font-size:11px;color:#6b7280;margin:5px 2px 0;line-height:1.45}`;
  try { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); } catch(_){}
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nyDay = ts => new Date(ts).toLocaleDateString('en-CA', {timeZone:'America/New_York'});
  const nyNow = () => new Date().toLocaleTimeString('en-GB', {timeZone:'America/New_York', hour:'2-digit', minute:'2-digit', hour12:false});

  const late = (date, due) => date < nyDay(Date.now()) || (date === nyDay(Date.now()) && nyNow() >= due);
  // o: { lang, date, fresh:{'지점|부문':{low,no}}, must:{지점ID:기록}|null, daily:{지점ID:1}|null, notes:{지점:답글 수},
  //      row: (지점, 지점ID, 보고 있음) => onclick 코드 또는 '', open: 펼친 지점, title }
  function table(o){
    const L = o.lang === 'en' ? 1 : o.lang === 'es' ? 2 : 0, T = a => a[L];
    const blank = due => late(o.date, due) ? '<td class="miss">–</td>' : '<td class="wait">·</td>';
    let h = '<div class="fb-h"><span>' + esc(o.title || T(['🥬 지점별 보고','🥬 Reports by store','🥬 Reportes por tienda'])) + '</span><small>' + esc(o.date.slice(5).replace('-', '/')) + '</small></div><table><tr><th></th>' +
      ZONES.map(z => '<th>' + z[1] + '<small>' + z[2 + L] + '</small></th>').join('') +
      (o.must ? '<th>🏆<small>Must</small></th>' : '') + (o.daily ? '<th>📝<small>' + T(['매장','Store','Tienda']) + '</small></th>' : '') + '</tr>';
    STORES.forEach(([s, br, ko, en]) => {
      const has = ZONES.some(z => o.fresh[s + '|' + z[0]]) || !!(o.posted || {})[s];
      if (s === 'wpb' && !has) return;                                        // 아직 보고를 시작하지 않은 지점
      const act = o.row(s, br, has), n = (o.notes || {})[s];
      h += '<tr' + (act ? ' data-has="1" onclick="' + esc(act) + '"' : '') + (o.open(s, br) ? ' class="on"' : '') + '><td class="st">' + (L ? en : ko) + (n ? ' 💬' + n : '') + '</td>';
      // 낸 칸을 누르면 그 부문 세부로 (cell 이 없으면 지점 줄과 같다)
      const on = k => { const a = o.cell && o.cell(s, br, k); return a ? ' style="cursor:pointer" onclick="event.stopPropagation();' + esc(a) + '"' : ''; };
      ZONES.forEach(z => {
        const c = o.fresh[s + '|' + z[0]];
        h += !c ? blank('10:00') : c.low || c.no ? '<td class="chk"' + on(z[0]) + '>' + (c.no ? '<i class="no">✗' + (+c.no) + '</i>' : '') + (c.low ? '<i class="low">▼' + (+c.low) + '</i>' : '') + '</td>' : '<td' + on(z[0]) + '>✓</td>';
      });
      if (o.must) {
        const r = o.must[br], p = r && r.total ? Math.round(r.chk / r.total * 100) : 0;
        h += !r || !r.chk ? blank('17:00') : '<td' + (r.chk / r.total >= .9 ? '' : ' class="chk"') + '>' + p + '%</td>';
      }
      if (o.daily) h += o.daily[br] ? '<td' + on('daily') + '>✓</td>' : blank('21:30');
      h += '</tr>';
    });
    const tap = T([' · 누르면 자세히',' · tap for details',' · toque para ver']);
    return h + '</table><div class="fb-f">' + T(['✓ 이상 없음 · ✗ 없음 · ▼ 부족 · – 안 냄','✓ all good · ✗ none · ▼ low · – not sent','✓ bien · ✗ no hay · ▼ poco · – no enviado']) + tap + '</div>';
  }

  // 지점 하나가 오늘 낸 보고 수 (신선 7부문 + Must-Stock 90% + 매장 상황 보고). 못 읽은 항목은 전체 수에서 뺀다
  function count(d, br){
    const s = (STORES.find(x => x[1] === br) || [])[0], m = d.must && d.must[br];
    return { n: ZONES.filter(z => d.fresh[s + '|' + z[0]]).length + (m && m.total && m.chk / m.total >= .9 ? 1 : 0) + (d.daily && d.daily[br] ? 1 : 0),
             of: ZONES.length + (d.must ? 1 : 0) + (d.daily ? 1 : 0) };
  }

  async function get(p){
    for (let i = 0; i < 6; i++) {
      const r = await fetch(FB + '/' + p, { cache:'no-store' });
      if (r.ok) return (await r.json()) || {};
      if (r.status !== 401) break;                                            // 로그인 준비 전이면 잠깐 뒤 다시
      await new Promise(z => setTimeout(z, 700));
    }
    throw new Error('store-board ' + p.split('.json')[0]);
  }
  // 오늘 제출 기록 (신선·Must-Stock 은 제출 요약, 매장 상황 보고는 매니징 룸 글). 신선을 못 읽으면 던진다 — '안 냄'으로 잘못 보이면 안 된다.
  async function loadToday(){
    const date = nyDay(Date.now()), [hh, mm] = nyNow().split(':').map(Number);
    const since = Date.now() - (hh * 60 + mm + 1) * 60000;
    const soft = p => p.catch(e => { console.warn('[store-board]', e); return null; });
    const [f, must, msgs] = await Promise.all([
      get('inventory/keyItems/fresh/sent/' + date + '.json'),
      soft(get('inventory/keyItems/must/sent/' + date + '.json')),
      soft(get('chat/messages/managing.json?orderBy=%22$key%22&startAt=%22m' + since + '%22')) ]);
    const fresh = {}; let daily = null;
    Object.values(f).forEach(r => { if (r && r.store && r.zone) fresh[r.store + '|' + r.zone] = { low: r.low || 0, no: r.no || 0 }; });
    if (msgs) { daily = {}; Object.values(msgs).forEach(m => {
      if (!m || !m._dailyReport || m.deleted) return;
      const d = /📅\s*(\d{4}-\d{2}-\d{2})/.exec(m.text || '');
      if ((d ? d[1] : nyDay(m.ts)) === date) daily[m.senderBranch] = 1; }); }
    return { date, fresh, must, daily };
  }
  window.kmStoreBoard = { STORES, ZONES, table, count, late, loadToday, nyDay };
})();
